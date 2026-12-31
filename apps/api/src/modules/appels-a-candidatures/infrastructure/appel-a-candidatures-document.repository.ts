import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import {
  lockAppelACandidaturesRawQuery,
  updateAppelACandidaturesPrecisionsRawQuery,
} from '../../../generated/prisma/sql';
import { assertNever } from '../../../utils/assert-never';
import { DateOnly } from '../../../utils/date-only';
import { makeId } from '../../../utils/id';
import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';
import { Files } from '../../framework/files';
import type {
  AppelACandidaturesAction,
  AppelACandidaturesChangedField,
  PrecisionChange,
} from '../domain/appel-a-candidatures';
import {
  type Destinataire,
  printedDestinatairesOf,
  proposedDestinatairesOf,
} from '../domain/appel-a-candidatures-destinataires';
import {
  AppelACandidaturesDocument,
  AppelACandidaturesDocumentDeleted,
  AppelACandidaturesDocumentGenerated,
  AppelACandidaturesDocumentUpdated,
  AppelACandidaturesDocumentValidated,
  type DocumentActor,
  documentStatusOf,
} from '../domain/appel-a-candidatures-document';

import { changedPosteOf } from './appel-a-candidatures.repository';
import { PostesProfiles } from './postes-profiles';
import { SIGNED_DOCUMENT_SELECT } from './signed-document.select';

@Injectable()
export class AppelACandidaturesDocumentRepository {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly files: Files,
    private readonly postesProfiles: PostesProfiles,
  ) {}

  /** the session does not carry the fonction au CSM that tells the SG and the SGA apart */
  @Transactional(Propagation.Mandatory)
  async actorOf(actor: { id: string; isAdmin: boolean }): Promise<DocumentActor> {
    const user = await this.db.tx.user.findUnique({
      select: { fonctionAuCsm: true } satisfies Prisma.UserSelect,
      where: { id: actor.id },
    });
    return { ...actor, fonctionAuCsm: user?.fonctionAuCsm ?? null };
  }

  /** a change of the appel waits for the end of the transaction */
  @Transactional(Propagation.Mandatory)
  async find({ appelId }: { appelId: string }): Promise<AppelACandidaturesDocument> {
    await this.db.tx.$queryRawTyped(lockAppelACandidaturesRawQuery(appelId));
    const appel = await this.db.tx.appelACandidatures.findUnique({
      select: {
        attachments: SIGNED_DOCUMENT_SELECT,
        deadline: true,
        document: {
          select: {
            date: true,
            destinataires: { select: { fonction: true, gender: true } },
            html: true,
            pdfId: true,
            signataire: true,
          },
        },
        id: true,
        publishedOn: true,
        signedVersionOutdated: true,
        status: true,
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
      where: { id: appelId },
    });
    if (!appel) throw new NotFoundException();
    const proposedDestinataires = proposedDestinatairesOf(
      await this.db.tx.appelACandidaturesDestinataire.findMany({
        select: { fonction: true, gender: true } satisfies Prisma.AppelACandidaturesDestinataireSelect,
      }),
    );

    const { document } = appel;
    return AppelACandidaturesDocument.from({
      appel: {
        deadline: DateOnly.fromOptionalUtcDate(appel.deadline),
        id: appel.id,
        publishedOn: DateOnly.fromOptionalUtcDate(appel.publishedOn),
        signed: appel.attachments.length > 0,
        status: appel.status,
        targetPostes: appel.targetPostes,
        type: appel.type,
      },
      document: document && {
        date: DateOnly.fromUtcDate(document.date),
        destinataires: printedDestinatairesOf(document.destinataires, proposedDestinataires),
        html: document.html,
        signataire: document.signataire,
        status: documentStatusOf(appel, document, appel.attachments),
      },
      proposedDestinataires,
    });
  }

  @Transactional(Propagation.Mandatory)
  async persist(document: AppelACandidaturesDocument): Promise<void> {
    for (const message of document.messages) {
      if (message instanceof AppelACandidaturesDocumentDeleted) await this.persistDeleted(message);
      else if (message instanceof AppelACandidaturesDocumentGenerated) await this.persistGenerated(message);
      else if (message instanceof AppelACandidaturesDocumentUpdated) await this.persistUpdated(message);
      else if (message instanceof AppelACandidaturesDocumentValidated) await this.persistValidated(message);
      else assertNever(message);
    }
  }

  private async persistDeleted(message: AppelACandidaturesDocumentDeleted) {
    // a validation may have gone first since the document was read
    const { count } = await this.db.tx.appelACandidaturesDocument.deleteMany({
      where: { appelId: message.id, pdfId: null },
    });
    if (count === 0) throw new NotFoundException();

    await this.journal('DOCUMENT_DELETED', message);
  }

  private async persistGenerated(message: AppelACandidaturesDocumentGenerated) {
    await this.updateAppel(message);
    await this.db.tx.appelACandidaturesDocument.create({
      data: {
        appelId: message.id,
        date: message.metadata.date.toDate(),
        destinataires: { create: [...message.metadata.destinataires] },
        signataire: message.metadata.signataire,
      },
    });
    await this.journal('DOCUMENT_GENERATED', message);
  }

  private async persistUpdated(message: AppelACandidaturesDocumentUpdated) {
    await this.updateAppel(message);
    const previous = await this.db.tx.appelACandidaturesDocument.findUnique({
      select: {
        pdf: { select: { id: true, path: true } },
      } satisfies Prisma.AppelACandidaturesDocumentSelect,
      where: { appelId: message.id },
    });
    await this.db.tx.appelACandidaturesDocument.update({
      data: {
        date: message.metadata.date.toDate(),
        html: message.html,
        // a text edited or generated again catches up with its appel while a kept one stays behind
        ...(message.html !== undefined && { outdated: false }),
        ...(message.backToDraft && { pdfId: null }),
        signataire: message.metadata.signataire,
      },
      where: { appelId: message.id },
    });
    if (message.signedVersionOutdated)
      await this.db.tx.appelACandidatures.update({
        data: { signedVersionOutdated: true },
        where: { id: message.id },
      });
    if (message.backToDraft && previous?.pdf) this.files.delete([previous.pdf]);
    if (message.fields.some(({ field }) => field === 'DOCUMENT_DESTINATAIRES')) {
      await this.db.tx.appelACandidaturesDocumentDestinataire.deleteMany({ where: { appelId: message.id } });
      await this.db.tx.appelACandidaturesDocumentDestinataire.createMany({
        data: message.metadata.destinataires.map((destinataire) => ({
          ...destinataire,
          appelId: message.id,
        })),
      });
      await this.proposeDestinataires(message.changedDestinataires);
    }

    // a change the document does not print is an update of the appel as from its form: the trace of the document dates
    // its draft from its updates
    await this.journal(message.backToDraft ? 'DOCUMENT_UPDATED' : 'UPDATED', message);
  }

  private async persistValidated(message: AppelACandidaturesDocumentValidated) {
    // a change may have gone first since the pdf was rendered
    const { count } = await this.db.tx.appelACandidaturesDocument.updateMany({
      data: { pdfId: message.pdfId },
      where: { appelId: message.id, pdfId: null },
    });
    if (count === 0) throw new NotFoundException();

    await this.journal('DOCUMENT_VALIDATED', message);
  }

  /** inserted once then updated in place since two saves may cross */
  private async proposeDestinataires(destinataires: readonly Destinataire[]) {
    await this.db.tx.appelACandidaturesDestinataire.createMany({
      data: [...destinataires],
      skipDuplicates: true,
    });
    for (const gender of ['FEMALE', 'MALE'] as const)
      await this.db.tx.appelACandidaturesDestinataire.updateMany({
        data: { gender },
        where: {
          fonction: {
            in: destinataires
              .filter((destinataire) => destinataire.gender === gender)
              .map(({ fonction }) => fonction),
          },
        },
      });
  }

  private async updateAppel(
    message: AppelACandidaturesDocumentGenerated | AppelACandidaturesDocumentUpdated,
  ) {
    // a deletion may have gone first since the appel was read
    const { count } = await this.db.tx.appelACandidatures.updateMany({
      data: {
        deadline: message.metadata.deadline.toDate(),
        publishedOn: message.metadata.publishedOn.toDate(),
      },
      where: { id: message.id },
    });
    if (count === 0) throw new NotFoundException();

    const changed = message.precisions.flatMap(({ line: { id, precision } }) =>
      precision === null ? [] : [{ id, precision }],
    );
    if (changed.length > 0)
      await this.db.tx.$queryRawTyped(
        updateAppelACandidaturesPrecisionsRawQuery(
          message.id,
          changed.map(({ id }) => id),
          changed.map(({ precision }) => precision),
          this.clock.now(),
        ),
      );
    await this.postesProfiles.link(message, message.metadata.targetPostes, message.foundPosteProfileIds);
  }

  private async journal(
    action: AppelACandidaturesAction,
    message: {
      authorId: string;
      fields?: readonly AppelACandidaturesChangedField[];
      id: string;
      precisions?: readonly PrecisionChange[];
    },
  ) {
    await this.db.tx.appelACandidaturesChange.create({
      data: {
        action,
        appelId: message.id,
        at: this.clock.now(),
        authorId: message.authorId,
        changedPostes: {
          create: (message.precisions ?? []).map(({ change, line }) =>
            changedPosteOf('POSTE_PRECISION', change, line),
          ),
        },
        fields: {
          create: (message.fields ?? []).map(({ change, dateAfter, dateBefore, field }) => ({
            dateAfter: dateAfter?.toDate() ?? null,
            dateBefore: dateBefore?.toDate() ?? null,
            field,
            fieldChange: change,
          })),
        },
        id: makeId(),
      },
    });
  }
}
