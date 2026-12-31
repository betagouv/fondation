import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { lockAppelACandidaturesRawQuery } from '../../../generated/prisma/sql';
import { assertNever } from '../../../utils/assert-never';
import { DateOnly } from '../../../utils/date-only';
import { makeId } from '../../../utils/id';
import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';
import { Files } from '../../framework/files';
import {
  type AddedAndRemoved,
  AppelACandidatures,
  type AppelACandidaturesAction,
  AppelACandidaturesCreated,
  type AppelACandidaturesField,
  type AppelACandidaturesFieldChange,
  AppelACandidaturesDeleted,
  AppelACandidaturesPublished,
  AppelACandidaturesUpdated,
  AppelHasCandidatures,
} from '../domain/appel-a-candidatures';
import { documentStatusOf } from '../domain/appel-a-candidatures-document';
import type { TargetPoste } from '../domain/target-poste';

import { PostesProfiles } from './postes-profiles';
import { SIGNED_DOCUMENT_SELECT } from './signed-document.select';

@Injectable()
export class AppelACandidaturesRepository {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly files: Files,
    private readonly postesProfiles: PostesProfiles,
  ) {}

  /** a validation of its document waits for the end of the transaction */
  @Transactional(Propagation.Mandatory)
  async find({ id }: { id: string }): Promise<AppelACandidatures> {
    await this.db.tx.$queryRawTyped(lockAppelACandidaturesRawQuery(id));
    const appel = await this.db.tx.appelACandidatures.findUnique({
      select: {
        _count: { select: { candidatures: true } },
        attachments: SIGNED_DOCUMENT_SELECT,
        comment: true,
        deadline: true,
        document: { select: { html: true, pdfId: true } },
        id: true,
        publishedOn: true,
        signedVersionOutdated: true,
        status: true,
        targetJuridictions: { select: { adaptsLignesDirectricesDeGestion: true, juridictionId: true } },
        targetJuridictionTypes: { select: { type: true } },
        targetPostes: {
          orderBy: { rank: 'asc' },
          select: {
            adaptsLignesDirectricesDeGestion: true,
            chambre: true,
            fonction: true,
            id: true,
            posteProfileId: true,
            precision: true,
            profiled: true,
          },
        },
        type: true,
      } satisfies Prisma.AppelACandidaturesSelect,
      where: { id },
    });
    if (!appel) throw new NotFoundException();
    const { _count, attachments, signedVersionOutdated: _, ...props } = appel;
    const documentStatus = documentStatusOf(appel, appel.document, attachments);

    return AppelACandidatures.from({
      ...props,
      deadline: DateOnly.fromOptionalUtcDate(appel.deadline),
      document: documentStatus && {
        isEdited: (appel.document?.html ?? null) !== null,
        isGenerated: appel.document !== null,
        status: documentStatus,
      },
      // a withdrawn one included
      hasCandidatures: _count.candidatures > 0,
      lignesDirectricesDeGestionAdaptations: appel.targetJuridictions
        .filter(({ adaptsLignesDirectricesDeGestion }) => adaptsLignesDirectricesDeGestion)
        .map(({ juridictionId }) => juridictionId),
      publishedOn: DateOnly.fromOptionalUtcDate(appel.publishedOn),
      targetJuridictions: appel.targetJuridictions.map(({ juridictionId }) => juridictionId),
      targetJuridictionTypes: appel.targetJuridictionTypes.map(({ type }) => type),
    });
  }

  /** until the transaction ends, the other sendings under the appel, its update and its deletion wait */
  @Transactional(Propagation.Mandatory)
  async lock({ id }: { id: string }): Promise<void> {
    await this.db.tx.$queryRawTyped(lockAppelACandidaturesRawQuery(id));
  }

  @Transactional(Propagation.Mandatory)
  async persist(appel: AppelACandidatures): Promise<void> {
    for (const message of appel.messages) {
      if (message instanceof AppelACandidaturesCreated) await this.persistCreated(message);
      else if (message instanceof AppelACandidaturesDeleted) await this.persistDeleted(message);
      else if (message instanceof AppelACandidaturesPublished) await this.persistPublished(message);
      else if (message instanceof AppelACandidaturesUpdated) await this.persistUpdated(message);
      else assertNever(message);
    }
  }

  private async persistCreated(message: AppelACandidaturesCreated) {
    await this.postesProfiles.ensureKnown(message.metadata.targetPostes);
    await this.db.tx.appelACandidatures.create({
      data: {
        ...columnsOf(message.metadata),
        createdOn: message.createdOn.toDate(),
        id: message.id,
        targetJuridictions: { create: targetJuridictionsOf(message.metadata) },
        targetJuridictionTypes: { create: message.metadata.targetJuridictionTypes.map((type) => ({ type })) },
        targetPostes: {
          create: message.metadata.targetPostes.map((line, rank) => ({
            ...line,
            precisionTypedAt: line.precision === null ? null : this.clock.now(),
            rank,
          })),
        },
      },
    });
    await this.postesProfiles.link(message, message.metadata.targetPostes, message.foundPosteProfileIds);
    await this.journal('CREATED', message);
  }

  private async persistDeleted(message: AppelACandidaturesDeleted) {
    // since the appel was read, another deletion may have gone first, or a sending stored a candidature
    // (it held the lock on the appel: this deletion waited for it, then the foreign key refuses it)
    const attachments = await this.db.tx.appelACandidaturesAttachment.findMany({
      select: {
        file: { select: { id: true, path: true } },
      } satisfies Prisma.AppelACandidaturesAttachmentSelect,
      where: { appelId: message.id },
    });
    const document = await this.db.tx.appelACandidaturesDocument.findUnique({
      select: {
        pdf: { select: { id: true, path: true } },
      } satisfies Prisma.AppelACandidaturesDocumentSelect,
      where: { appelId: message.id },
    });
    const { count } = await this.db.tx.appelACandidatures
      .deleteMany({ where: { id: message.id } })
      .catch((err: unknown) => {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003')
          throw new AppelHasCandidatures();
        throw err;
      });
    if (count === 0) throw new NotFoundException();
    this.files.delete([...attachments.map(({ file }) => file), ...(document?.pdf ? [document.pdf] : [])]);

    await this.journal('DELETED', message);
  }

  private async persistPublished(message: AppelACandidaturesPublished) {
    await this.db.tx.appelACandidatures.update({ data: { status: 'PUBLISHED' }, where: { id: message.id } });
    await this.journal('PUBLISHED', message);
  }

  private async persistUpdated(message: AppelACandidaturesUpdated) {
    // a deletion may have gone first since the appel was read
    const { count } = await this.db.tx.appelACandidatures.updateMany({
      data: {
        ...columnsOf(message.metadata),
        ...(message.signedVersionOutdated && { signedVersionOutdated: true }),
      },
      where: { id: message.id },
    });
    if (count === 0) throw new NotFoundException();
    if (message.documentBackToDraft) await this.documentBackToDraft(message);
    if (message.editedText !== 'KEPT')
      await this.db.tx.appelACandidaturesDocument.update({
        data: message.editedText === 'DISCARDED' ? { html: null, outdated: false } : { outdated: true },
        where: { appelId: message.id },
      });

    await this.db.tx.appelACandidaturesTargetJuridictionType.deleteMany({ where: { appelId: message.id } });
    await this.db.tx.appelACandidaturesTargetJuridictionType.createMany({
      data: message.metadata.targetJuridictionTypes.map((type) => ({ appelId: message.id, type })),
    });
    await this.db.tx.appelACandidaturesTargetJuridiction.deleteMany({ where: { appelId: message.id } });
    await this.db.tx.appelACandidaturesTargetJuridiction.createMany({
      data: targetJuridictionsOf(message.metadata).map((juridiction) => ({
        ...juridiction,
        appelId: message.id,
      })),
    });
    await this.postesProfiles.ensureKnown(message.metadata.targetPostes);
    // a line written again keeps the date of its precision unless the update types it
    const typedAt = new Map(
      (
        await this.db.tx.appelACandidaturesTargetPoste.findMany({
          select: {
            id: true,
            precisionTypedAt: true,
          } satisfies Prisma.AppelACandidaturesTargetPosteSelect,
          where: { appelId: message.id },
        })
      ).map(({ id, precisionTypedAt }) => [id, precisionTypedAt]),
    );
    const retyped = new Set(message.precisions.map(({ line }) => line.id));
    await this.db.tx.appelACandidaturesTargetPoste.deleteMany({ where: { appelId: message.id } });
    await this.db.tx.appelACandidaturesTargetPoste.createMany({
      data: message.metadata.targetPostes.map((line, rank) => ({
        ...line,
        appelId: message.id,
        precisionTypedAt:
          line.precision === null
            ? null
            : retyped.has(line.id)
              ? this.clock.now()
              : (typedAt.get(line.id) ?? this.clock.now()),
        rank,
      })),
    });
    await this.postesProfiles.link(message, message.metadata.targetPostes, message.foundPosteProfileIds);
    await this.journal('UPDATED', message, {
      changedJuridictions: {
        create: [
          ...itemChangesOf(message.juridictions).map(({ fieldChange, item }) => ({
            field: 'TARGET_JURIDICTIONS' as const,
            fieldChange,
            juridictionId: item,
          })),
          ...itemChangesOf(message.adaptations).map(({ fieldChange, item }) => ({
            field: 'LIGNES_DIRECTRICES_DE_GESTION_ADAPTATION' as const,
            fieldChange,
            juridictionId: item,
          })),
        ],
      },
      changedPostes: {
        create: [
          ...itemChangesOf(message.postes).map(({ fieldChange, item }) =>
            changedPosteOf('TARGET_POSTES', fieldChange, item),
          ),
          ...itemChangesOf(message.adaptedPostes).map(({ fieldChange, item }) =>
            changedPosteOf('LIGNES_DIRECTRICES_DE_GESTION_ADAPTATION', fieldChange, item),
          ),
          ...message.precisions.map(({ change, line }) => changedPosteOf('POSTE_PRECISION', change, line)),
          ...message.postesProfiles.map((line) => changedPosteOf('POSTE_PROFILE', 'CHANGED', line)),
        ],
      },
      fields: {
        create: message.fields.map(({ change, dateAfter, dateBefore, field, typeAfter, typeBefore }) => ({
          dateAfter: dateAfter?.toDate() ?? null,
          dateBefore: dateBefore?.toDate() ?? null,
          field,
          fieldChange: change,
          typeAfter,
          typeBefore,
        })),
      },
    });
    if (message.documentBackToDraft) await this.journal('DOCUMENT_UPDATED', message);
  }

  private async documentBackToDraft({ id: appelId }: AppelACandidaturesUpdated) {
    const document = await this.db.tx.appelACandidaturesDocument.findUnique({
      select: {
        pdf: { select: { id: true, path: true } },
      } satisfies Prisma.AppelACandidaturesDocumentSelect,
      where: { appelId },
    });
    await this.db.tx.appelACandidaturesDocument.update({
      data: { pdfId: null },
      where: { appelId },
    });
    if (document?.pdf) this.files.delete([document.pdf]);
  }

  private async journal(
    action: AppelACandidaturesAction,
    message: { authorId: string; id: string },
    details: Pick<
      Prisma.AppelACandidaturesChangeCreateInput,
      'changedJuridictions' | 'changedPostes' | 'fields'
    > = {},
  ) {
    await this.db.tx.appelACandidaturesChange.create({
      data: {
        ...details,
        action,
        appelId: message.id,
        at: this.clock.now(),
        authorId: message.authorId,
        id: makeId(),
      },
    });
  }
}

function itemChangesOf<T>(items: AddedAndRemoved<T>) {
  return [
    ...items.added.map((item) => ({ fieldChange: 'ADDED' as const, item })),
    ...items.removed.map((item) => ({ fieldChange: 'REMOVED' as const, item })),
  ];
}

function targetJuridictionsOf(metadata: AppelACandidaturesCreated['metadata']) {
  return metadata.targetJuridictions.map((juridictionId) => ({
    adaptsLignesDirectricesDeGestion: metadata.lignesDirectricesDeGestionAdaptations.includes(juridictionId),
    juridictionId,
  }));
}

/** the journal names a poste by its id and keeps what it was: the appel may remove it since */
export function changedPosteOf(
  field: AppelACandidaturesField,
  fieldChange: AppelACandidaturesFieldChange,
  line: TargetPoste,
) {
  return {
    chambre: line.chambre,
    field,
    fieldChange,
    fonction: line.fonction,
    profiled: line.profiled,
    targetPosteId: line.id,
  };
}

function columnsOf(metadata: AppelACandidaturesCreated['metadata']) {
  return {
    comment: metadata.comment,
    deadline: metadata.deadline?.toDate() ?? null,
    publishedOn: metadata.publishedOn?.toDate() ?? null,
    type: metadata.type,
  };
}
