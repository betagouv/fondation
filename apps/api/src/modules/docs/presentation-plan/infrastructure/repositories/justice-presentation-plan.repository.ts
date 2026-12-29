import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable, InternalServerErrorException, Logger, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertNever } from '../../../../../utils/assert-never';
import { DateOnly } from '../../../../../utils/date-only';
import { assertIsDefined, isDefined } from '../../../../../utils/is-defined';
import { dateToTimeOnly, timeOnlyToDate } from '../../../../../utils/time-only';
import { Clock } from '../../../../framework/clock';
import { Db } from '../../../../framework/database';
import { Files } from '../../../../framework/files';
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { DocNominationFileOutcomeEnum } from '../../../shared/domain/doc-nomination-file-outcome';
import { DocsNominationFilesFinder } from '../../../shared/infrastructure/finders/docs-nomination-files.finder';
import {
  ORDRE_DU_JOUR_CONTENT_VERSIONS,
  ordreDuJourContentOf,
} from '../../../shared/infrastructure/ordre-du-jour-content';
import {
  JusticePresentationPlan,
  JusticePresentationPlanOrdreDuJourRemoved,
  JusticePresentationPlanContentChecked,
  JusticePresentationPlanCreated,
  JusticePresentationPlanDeleted,
  JusticePresentationPlanPresented,
  JusticePresentationPlanUnPresented,
  JusticePresentationPlanUpdated,
} from '../../domain/justice-presentation-plan';
import { JusticePresentationPlanContent } from '../../domain/justice-presentation-plan-content';
import { JusticePresentationPlanSettings } from '../../domain/justice-presentation-plan-settings';
import { presentationPlanStatusOf } from '../presentation-plan-status';

@Injectable()
export class JusticePresentationPlanRepository {
  private readonly logger = new Logger(JusticePresentationPlanRepository.name);

  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly docsNominationFilesFinder: DocsNominationFilesFinder,
    private readonly files: Files,
  ) {}

  @Transactional()
  async find(query: { id: string }): Promise<JusticePresentationPlan> {
    const found = await this.db.tx.justicePresentationPlan.findUnique({
      where: { id: query.id },
      select: {
        date: true,
        hasRenunciation: true,
        id: true,
        isPresented: true,
        justiceDepartmentContactId: true,
        membres: { select: { isAbsent: true, membreId: true } },
        nominationFiles: {
          select: {
            name: true,
            nominationFileId: true,
            number: true,
            outcome: true,
            outcomeComment: true,
            targetedGrade: true,
            targetedPosition: true,
          },
        },
        ordresDuJour: {
          select: { comment: true, ordreDuJour: { select: { formation: true } }, ordreDuJourId: true },
        },
        outdated: true,
        pdfId: true,
        presidentDeSeanceId: true,
        secretaireDeSeanceId: true,
        time: true,
      } satisfies Prisma.JusticePresentationPlanSelect,
    });

    if (!found || found.ordresDuJour.length === 0) throw new NotFoundException();
    return JusticePresentationPlan.from({
      content: JusticePresentationPlanContent.from(
        found.nominationFiles.flatMap(({ nominationFileId, ...file }) =>
          isDefined(nominationFileId) ? [{ ...file, nominationFileId }] : [],
        ),
      ),
      formation: prismaFormationEnumToFormationEnum(
        assertIsDefined(found.ordresDuJour[0]).ordreDuJour.formation,
      ),
      id: found.id,
      isPresented: found.isPresented,
      isValidated: presentationPlanStatusOf(found) === 'VALIDATED',
      ordreDuJourIds: found.ordresDuJour.map(({ ordreDuJourId }) => ordreDuJourId),
      outdated: found.outdated,
      settings: JusticePresentationPlanSettings.from({
        date: DateOnly.fromUtcDate(found.date),
        hasRenunciation: found.hasRenunciation,
        justiceContactId: String(found.justiceDepartmentContactId),
        membres: found.membres.map(({ isAbsent, membreId }) => ({ id: membreId, isAbsent })),
        ordresDuJour: found.ordresDuJour.map(({ ordreDuJourId, comment }) => ({
          comment: comment || null,
          id: ordreDuJourId,
        })),
        presidentDeSeanceId: found.presidentDeSeanceId,
        secretaireDeSeanceId: found.secretaireDeSeanceId,
        time: dateToTimeOnly(found.time),
      }),
      startTime: dateToTimeOnly(found.time),
    });
  }

  @Transactional(Propagation.Mandatory)
  async persist(plan: JusticePresentationPlan): Promise<void> {
    for (const message of plan.messages) {
      if (
        message instanceof JusticePresentationPlanCreated ||
        message instanceof JusticePresentationPlanUpdated
      ) {
        await this.persistJusticePresentationPlanUpserted(message);
      } else if (message instanceof JusticePresentationPlanDeleted) {
        await this.persistJusticePresentationPlanDeleted(message);
      } else if (message instanceof JusticePresentationPlanPresented) {
        await this.persistJusticePresentationPlanPresented(message);
      } else if (message instanceof JusticePresentationPlanUnPresented) {
        await this.persistJusticePresentationPlanUnPresented(message);
      } else if (message instanceof JusticePresentationPlanContentChecked) {
        await this.persistJusticePresentationPlanContentChecked(message);
      } else if (message instanceof JusticePresentationPlanOrdreDuJourRemoved) {
        await this.persistJusticePresentationPlanOrdreDuJourRemoved(message);
      } else {
        assertNever(message);
      }
    }
  }

  private async persistJusticePresentationPlanUpserted(
    message: JusticePresentationPlanCreated | JusticePresentationPlanUpdated,
  ) {
    const justiceContact = await this.db.tx.justiceDepartmentContact.findUnique({
      where: { id: BigInt(message.state.justiceContactId) },
      select: { id: true, name: true } satisfies Prisma.JusticeDepartmentContactSelect,
    });

    if (!justiceContact) {
      this.logger.error(`unknown justice contact: ${message.state.justiceContactId}`);
      throw new InternalServerErrorException();
    }

    const ordresDuJour = await this.db.tx.ordreDuJour.findMany({
      where: { id: { in: message.state.ordresDuJour.map(({ id }) => id) } },
      select: {
        id: true,
        sessionId: true,
        sessionName: true,
        formation: true,
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: {
            status: true,
            nominationFiles: {
              select: { nominationFileId: true },
              where: { nominationFileId: { not: null } },
            },
          },
        },
      } satisfies Prisma.OrdreDuJourSelect,
    });

    const nominationFiles = await Promise.all(
      ordresDuJour.map(async ({ id: ordreDuJourId, sessionId, sessionName, formation, versions }) => {
        const { items } = await this.docsNominationFilesFinder.find({
          sessionId,
          formation: prismaFormationEnumToFormationEnum(formation),
          ids: (ordreDuJourContentOf(versions)?.nominationFiles ?? []).map(
            ({ nominationFileId }) => nominationFileId as string,
          ),
        });

        return items
          .filter((file) => JusticePresentationPlanRepository.hasOutcome(file))
          .map((f) => ({ ...f, ordreDuJourId, sessionId, sessionName }));
      }),
    ).then((result) => result.flat());

    const nominationFilesCreateMany = nominationFiles.map((f) => ({
      ordreDuJourId: f.ordreDuJourId,
      sessionId: f.sessionId,
      sessionName: f.sessionName,
      nominationFileId: f.id,
      number: f.number,
      name: f.magistrat.name,
      grade: f.magistrat.position.grade,
      position: f.magistrat.position.label,
      targetedPosition: f.targetPosition.label,
      targetedGrade: f.targetPosition.grade,
      outcome: f.outcome.value,
      outcomeComment: f.outcome.comment,
      rapporteurs: f.rapporteurs.map(({ fullTitledName }) => fullTitledName),
    }));

    const data = {
      date: message.state.date.toDate(),
      hasRenunciation: message.state.hasRenunciation,
      isManuallyEdited: false,
      justiceDepartmentContactId: justiceContact.id,
      justiceDepartmentContactName: justiceContact.name,

      outdated: false,
      presidentDeSeanceFirstName: message.state.presidentDeSeance.firstName,
      presidentDeSeanceFonctionAuCsm: message.state.presidentDeSeance.fonctionAuCsm,
      presidentDeSeanceGender: message.state.presidentDeSeance.gender,
      presidentDeSeanceId: message.state.presidentDeSeance.id,
      presidentDeSeanceLastName: message.state.presidentDeSeance.lastName,

      presidentDeSeanceTitre: message.state.presidentDeSeance.titre,
      secretaireDeSeanceFirstName: message.state.secretaireDeSeance.firstName,
      secretaireDeSeanceFonctionAuCsm: message.state.secretaireDeSeance.fonctionAuCsm,
      secretaireDeSeanceGender: message.state.secretaireDeSeance.gender,
      secretaireDeSeanceId: message.state.secretaireDeSeance.id,
      secretaireDeSeanceLastName: message.state.secretaireDeSeance.lastName,

      secretaireDeSeanceTitre: message.state.secretaireDeSeance.titre,
      time: timeOnlyToDate(message.state.time),
    } satisfies Prisma.JusticePresentationPlanUncheckedUpdateInput;

    await this.db.tx.justicePresentationPlanToOrdreDuJour.deleteMany({
      where: { planId: message.id },
    });

    const stale = await this.db.tx.justicePresentationPlan.findUnique({
      where: { id: message.id },
      select: { pdf: { select: { id: true, path: true } } } satisfies Prisma.JusticePresentationPlanSelect,
    });

    await this.db.tx.justicePresentationPlanMembre.deleteMany({ where: { planId: message.id } });
    await this.db.tx.justicePresentationPlanNominationFile.deleteMany({ where: { planId: message.id } });

    await this.db.tx.justicePresentationPlan.upsert({
      where: { id: message.id },

      create: {
        ...data,
        membres: {
          createMany: { data: message.state.membres.map((m) => ({ membreId: m.id, isAbsent: m.isAbsent })) },
        },
        html: null,
        pdfId: null,
        id: message.id,
        createdBy: message.authorId,
        updatedAt: null,
        updatedBy: null,
        nominationFiles: { createMany: { data: nominationFilesCreateMany } },
        ordresDuJour: {
          createMany: {
            data: message.state.ordresDuJour.map(({ comment, id }) => ({
              comment: comment || undefined,
              ordreDuJourId: id,
            })),
          },
        },
      },

      update: {
        ...data,
        html: null,
        pdfId: null,
        updatedAt: this.clock.now(),
        updatedBy: message.authorId,
        membres: {
          createMany: { data: message.state.membres.map((m) => ({ membreId: m.id, isAbsent: m.isAbsent })) },
        },
        nominationFiles: { createMany: { data: nominationFilesCreateMany } },
        ordresDuJour: {
          createMany: {
            data: message.state.ordresDuJour.map(({ comment, id }) => ({
              comment: comment || undefined,
              ordreDuJourId: id,
            })),
          },
        },
      },
    });

    if (stale?.pdf) this.files.delete([stale.pdf]);
  }

  private async persistJusticePresentationPlanDeleted(message: JusticePresentationPlanDeleted) {
    await this.db.tx.justicePresentationPlanToOrdreDuJour.deleteMany({
      where: { planId: message.id },
    });

    const file = await this.db.tx.justicePresentationPlan.findUnique({
      where: { id: message.id },
      select: { pdf: { select: { id: true, path: true } } } satisfies Prisma.JusticePresentationPlanSelect,
    });

    await this.db.tx.justicePresentationPlan.delete({
      where: { id: message.id },
    });

    if (file?.pdf) this.files.delete([file.pdf]);
  }

  private async persistJusticePresentationPlanPresented(message: JusticePresentationPlanPresented) {
    await this.db.tx.justicePresentationPlan.update({
      where: { id: message.id },
      data: {
        isPresented: true,
        endTime: timeOnlyToDate(message.endTime),
        presentedAt: this.clock.now(),
        presentedBy: message.presenterId,
      },
    });
  }

  private async persistJusticePresentationPlanUnPresented(message: JusticePresentationPlanUnPresented) {
    await this.db.tx.justicePresentationPlan.update({
      where: { id: message.id },
      data: { endTime: null, isPresented: false, presentedAt: null, presentedBy: null },
    });
  }

  private async persistJusticePresentationPlanContentChecked(message: JusticePresentationPlanContentChecked) {
    await this.db.tx.justicePresentationPlan.update({
      where: { id: message.id },
      data: { outdated: message.outdated },
    });
  }

  private async persistJusticePresentationPlanOrdreDuJourRemoved(
    message: JusticePresentationPlanOrdreDuJourRemoved,
  ) {
    const ordreDuJour = { ordreDuJourId: message.ordreDuJourId, planId: message.id };

    await this.db.tx.justicePresentationPlanToOrdreDuJour.delete({
      where: { planId_ordreDuJourId: ordreDuJour },
    });
    await this.db.tx.justicePresentationPlanNominationFile.deleteMany({ where: ordreDuJour });

    // a text edited by hand is kept as it reads: the removal notice tells its author what to take out
    await this.db.tx.justicePresentationPlan.updateMany({
      where: { id: message.id, isManuallyEdited: false },
      data: { html: null },
    });

    await this.db.tx.justicePresentationPlanRemovedOrdreDuJour.upsert({
      where: { planId_ordreDuJourId: ordreDuJour },
      create: {
        ...ordreDuJour,
        takenByPlanId: message.takenByPlanId,
        removedAt: this.clock.now(),
        removedBy: message.removerId,
      },
      update: {
        takenByPlanId: message.takenByPlanId,
        removedAt: this.clock.now(),
        removedBy: message.removerId,
      },
    });
  }

  private static hasOutcome<
    T extends { outcome: { value: DocNominationFileOutcomeEnum; comment: string | null } | null },
  >(file: T): file is T & { outcome: NonNullable<T['outcome']> } {
    return isDefined(file.outcome);
  }
}
