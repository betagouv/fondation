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
import { DocIssuePropositionEnum } from '../../../shared/domain/doc-issue-proposition';
import { DocsPropositionsFinder } from '../../../shared/infrastructure/finders/docs-propositions.finder';
import {
  ORDRE_DU_JOUR_CONTENT_VERSIONS,
  ordreDuJourContentOf,
} from '../../../shared/infrastructure/ordre-du-jour-content';
import {
  NoticeDeRestitution,
  NoticeDeRestitutionOrdreDuJourRemoved,
  NoticeDeRestitutionContentChecked,
  NoticeDeRestitutionCreated,
  NoticeDeRestitutionDeleted,
  NoticeDeRestitutionRestitue,
  NoticeDeRestitutionRestitutionCancelled,
  NoticeDeRestitutionUpdated,
} from '../../domain/notice-de-restitution';
import { NoticeDeRestitutionContent } from '../../domain/notice-de-restitution-content';
import { NoticeDeRestitutionSettings } from '../../domain/notice-de-restitution-settings';
import { noticeDeRestitutionStatusOf } from '../notice-de-restitution-status';

@Injectable()
export class NoticeDeRestitutionRepository {
  private readonly logger = new Logger(NoticeDeRestitutionRepository.name);

  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly docsPropositionsFinder: DocsPropositionsFinder,
    private readonly files: Files,
  ) {}

  @Transactional()
  async find(query: { id: string }): Promise<NoticeDeRestitution> {
    const found = await this.db.tx.noticeDeRestitution.findUnique({
      select: {
        date: true,
        hasRenunciation: true,
        hasRestitution: true,
        id: true,
        membres: { select: { isAbsent: true, membreId: true } },
        ordresDuJour: {
          select: { comment: true, ordreDuJour: { select: { formation: true } }, ordreDuJourId: true },
        },
        outdated: true,
        pdfId: true,
        presidentDeSeanceId: true,
        propositions: {
          select: {
            issue: true,
            issueComment: true,
            name: true,
            number: true,
            propositionId: true,
            targetedGrade: true,
            targetedPoste: true,
          },
        },
        representantDsjId: true,
        secretaireDeSeanceId: true,
        time: true,
      } satisfies Prisma.NoticeDeRestitutionSelect,
      where: { id: query.id },
    });

    if (!found || found.ordresDuJour.length === 0) throw new NotFoundException();
    return NoticeDeRestitution.from({
      content: NoticeDeRestitutionContent.from(
        found.propositions.flatMap(({ propositionId, ...proposition }) =>
          isDefined(propositionId) ? [{ ...proposition, propositionId }] : [],
        ),
      ),
      formation: assertIsDefined(found.ordresDuJour[0]).ordreDuJour.formation,
      hasRestitution: found.hasRestitution,
      id: found.id,
      isValidated: noticeDeRestitutionStatusOf(found) === 'VALIDATED',
      ordreDuJourIds: found.ordresDuJour.map(({ ordreDuJourId }) => ordreDuJourId),
      outdated: found.outdated,
      settings: NoticeDeRestitutionSettings.from({
        date: DateOnly.fromUtcDate(found.date),
        hasRenunciation: found.hasRenunciation,
        membres: found.membres.map(({ isAbsent, membreId }) => ({ id: membreId, isAbsent })),
        ordresDuJour: found.ordresDuJour.map(({ ordreDuJourId, comment }) => ({
          comment: comment || null,
          id: ordreDuJourId,
        })),
        presidentDeSeanceId: found.presidentDeSeanceId,
        representantDsjId: String(found.representantDsjId),
        secretaireDeSeanceId: found.secretaireDeSeanceId,
        time: dateToTimeOnly(found.time),
      }),
      startTime: dateToTimeOnly(found.time),
    });
  }

  @Transactional(Propagation.Mandatory)
  async persist(noticeDeRestitution: NoticeDeRestitution): Promise<void> {
    for (const message of noticeDeRestitution.messages) {
      if (message instanceof NoticeDeRestitutionCreated || message instanceof NoticeDeRestitutionUpdated) {
        await this.persistNoticeDeRestitutionUpserted(message);
      } else if (message instanceof NoticeDeRestitutionDeleted) {
        await this.persistNoticeDeRestitutionDeleted(message);
      } else if (message instanceof NoticeDeRestitutionRestitue) {
        await this.persistNoticeDeRestitutionRestitue(message);
      } else if (message instanceof NoticeDeRestitutionRestitutionCancelled) {
        await this.persistNoticeDeRestitutionRestitutionCancelled(message);
      } else if (message instanceof NoticeDeRestitutionContentChecked) {
        await this.persistNoticeDeRestitutionContentChecked(message);
      } else if (message instanceof NoticeDeRestitutionOrdreDuJourRemoved) {
        await this.persistNoticeDeRestitutionOrdreDuJourRemoved(message);
      } else {
        assertNever(message);
      }
    }
  }

  private async persistNoticeDeRestitutionUpserted(
    message: NoticeDeRestitutionCreated | NoticeDeRestitutionUpdated,
  ) {
    const representantDsj = await this.db.tx.representantDsj.findUnique({
      select: { id: true, name: true } satisfies Prisma.RepresentantDsjSelect,
      where: { id: BigInt(message.state.representantDsjId) },
    });

    if (!representantDsj) {
      this.logger.error(`unknown représentant de la DSJ: ${message.state.representantDsjId}`);
      throw new InternalServerErrorException();
    }

    const ordresDuJour = await this.db.tx.ordreDuJour.findMany({
      select: {
        formation: true,
        id: true,
        sessionId: true,
        sessionName: true,
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: {
            propositions: {
              select: { propositionId: true },
              where: { propositionId: { not: null } },
            },
            status: true,
          },
        },
      } satisfies Prisma.OrdreDuJourSelect,
      where: { id: { in: message.state.ordresDuJour.map(({ id }) => id) } },
    });

    const propositions = await Promise.all(
      ordresDuJour.map(async ({ id: ordreDuJourId, sessionId, sessionName, formation, versions }) => {
        const { items } = await this.docsPropositionsFinder.find({
          formation,
          ids: (ordreDuJourContentOf(versions)?.propositions ?? []).map(
            ({ propositionId }) => propositionId as string,
          ),
          sessionId,
        });

        return items
          .filter((proposition) => NoticeDeRestitutionRepository.hasIssue(proposition))
          .map((f) => ({ ...f, ordreDuJourId, sessionId, sessionName }));
      }),
    ).then((result) => result.flat());

    const propositionsCreateMany = propositions.map((f) => ({
      grade: f.magistrat.poste.grade,
      issue: f.issue.value,
      issueComment: f.issue.comment,
      name: f.magistrat.name,
      number: f.number,
      ordreDuJourId: f.ordreDuJourId,
      poste: f.magistrat.poste.label,
      propositionId: f.id,
      rapporteurs: f.rapporteurs.map(({ fullTitledName }) => fullTitledName),
      sessionId: f.sessionId,
      sessionName: f.sessionName,
      targetedGrade: f.targetPoste.grade,
      targetedPoste: f.targetPoste.label,
    }));

    const data = {
      date: message.state.date.toDate(),
      hasRenunciation: message.state.hasRenunciation,
      isManuallyEdited: false,
      outdated: false,
      presidentDeSeanceFirstName: message.state.presidentDeSeance.firstName,

      presidentDeSeanceFonctionAuCsm: message.state.presidentDeSeance.fonctionAuCsm,
      presidentDeSeanceGender: message.state.presidentDeSeance.gender,
      presidentDeSeanceId: message.state.presidentDeSeance.id,
      presidentDeSeanceLastName: message.state.presidentDeSeance.lastName,
      presidentDeSeanceTitre: message.state.presidentDeSeance.titre,
      representantDsjId: representantDsj.id,

      representantDsjName: representantDsj.name,
      secretaireDeSeanceFirstName: message.state.secretaireDeSeance.firstName,
      secretaireDeSeanceFonctionAuCsm: message.state.secretaireDeSeance.fonctionAuCsm,
      secretaireDeSeanceGender: message.state.secretaireDeSeance.gender,
      secretaireDeSeanceId: message.state.secretaireDeSeance.id,
      secretaireDeSeanceLastName: message.state.secretaireDeSeance.lastName,

      secretaireDeSeanceTitre: message.state.secretaireDeSeance.titre,
      time: timeOnlyToDate(message.state.time),
    } satisfies Prisma.NoticeDeRestitutionUncheckedUpdateInput;

    await this.db.tx.noticeDeRestitutionToOrdreDuJour.deleteMany({
      where: { noticeDeRestitutionId: message.id },
    });

    const stale = await this.db.tx.noticeDeRestitution.findUnique({
      select: { pdf: { select: { id: true, path: true } } } satisfies Prisma.NoticeDeRestitutionSelect,
      where: { id: message.id },
    });

    await this.db.tx.noticeDeRestitutionMembre.deleteMany({ where: { noticeDeRestitutionId: message.id } });
    await this.db.tx.noticeDeRestitutionProposition.deleteMany({
      where: { noticeDeRestitutionId: message.id },
    });

    await this.db.tx.noticeDeRestitution.upsert({
      where: { id: message.id },

      create: {
        ...data,
        createdBy: message.authorId,
        html: null,
        id: message.id,
        membres: {
          createMany: { data: message.state.membres.map((m) => ({ isAbsent: m.isAbsent, membreId: m.id })) },
        },
        ordresDuJour: {
          createMany: {
            data: message.state.ordresDuJour.map(({ comment, id }) => ({
              comment: comment || undefined,
              ordreDuJourId: id,
            })),
          },
        },
        pdfId: null,
        propositions: { createMany: { data: propositionsCreateMany } },
        updatedAt: null,
        updatedBy: null,
      },

      update: {
        ...data,
        html: null,
        membres: {
          createMany: { data: message.state.membres.map((m) => ({ isAbsent: m.isAbsent, membreId: m.id })) },
        },
        ordresDuJour: {
          createMany: {
            data: message.state.ordresDuJour.map(({ comment, id }) => ({
              comment: comment || undefined,
              ordreDuJourId: id,
            })),
          },
        },
        pdfId: null,
        propositions: { createMany: { data: propositionsCreateMany } },
        updatedAt: this.clock.now(),
        updatedBy: message.authorId,
      },
    });

    if (stale?.pdf) this.files.delete([stale.pdf]);
  }

  private async persistNoticeDeRestitutionDeleted(message: NoticeDeRestitutionDeleted) {
    await this.db.tx.noticeDeRestitutionToOrdreDuJour.deleteMany({
      where: { noticeDeRestitutionId: message.id },
    });

    const file = await this.db.tx.noticeDeRestitution.findUnique({
      select: { pdf: { select: { id: true, path: true } } } satisfies Prisma.NoticeDeRestitutionSelect,
      where: { id: message.id },
    });

    await this.db.tx.noticeDeRestitution.delete({
      where: { id: message.id },
    });

    if (file?.pdf) this.files.delete([file.pdf]);
  }

  private async persistNoticeDeRestitutionRestitue(message: NoticeDeRestitutionRestitue) {
    await this.db.tx.noticeDeRestitution.update({
      data: {
        endTime: timeOnlyToDate(message.endTime),
        hasRestitution: true,
        restitutionAt: this.clock.now(),
        restitutionBy: message.restitutionAuthorId,
      },
      where: { id: message.id },
    });
  }

  private async persistNoticeDeRestitutionRestitutionCancelled(
    message: NoticeDeRestitutionRestitutionCancelled,
  ) {
    await this.db.tx.noticeDeRestitution.update({
      data: { endTime: null, hasRestitution: false, restitutionAt: null, restitutionBy: null },
      where: { id: message.id },
    });
  }

  private async persistNoticeDeRestitutionContentChecked(message: NoticeDeRestitutionContentChecked) {
    await this.db.tx.noticeDeRestitution.update({
      data: { outdated: message.outdated },
      where: { id: message.id },
    });
  }

  private async persistNoticeDeRestitutionOrdreDuJourRemoved(message: NoticeDeRestitutionOrdreDuJourRemoved) {
    const ordreDuJour = { noticeDeRestitutionId: message.id, ordreDuJourId: message.ordreDuJourId };

    await this.db.tx.noticeDeRestitutionToOrdreDuJour.delete({
      where: { noticeDeRestitutionId_ordreDuJourId: ordreDuJour },
    });
    await this.db.tx.noticeDeRestitutionProposition.deleteMany({ where: ordreDuJour });

    // a text edited by hand is kept as it reads: the removal notice tells its author what to take out
    await this.db.tx.noticeDeRestitution.updateMany({
      data: { html: null },
      where: { id: message.id, isManuallyEdited: false },
    });

    await this.db.tx.noticeDeRestitutionRemovedOrdreDuJour.upsert({
      create: {
        ...ordreDuJour,
        removedAt: this.clock.now(),
        removedBy: message.removerId,
        takenByNoticeDeRestitutionId: message.takenByNoticeDeRestitutionId,
      },
      update: {
        removedAt: this.clock.now(),
        removedBy: message.removerId,
        takenByNoticeDeRestitutionId: message.takenByNoticeDeRestitutionId,
      },
      where: { noticeDeRestitutionId_ordreDuJourId: ordreDuJour },
    });
  }

  private static hasIssue<
    T extends { issue: { value: DocIssuePropositionEnum; comment: string | null } | null },
  >(proposition: T): proposition is T & { issue: NonNullable<T['issue']> } {
    return isDefined(proposition.issue);
  }
}
