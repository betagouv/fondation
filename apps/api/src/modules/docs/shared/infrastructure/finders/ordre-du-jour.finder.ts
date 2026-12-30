import { Transactional } from '@nestjs-cls/transactional';
import {
  forwardRef,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema } from '../../../../../utils/date-only';
import { isDefined } from '../../../../../utils/is-defined';
import { partition } from '../../../../../utils/iterables';
import { dateToTimeOnly, timeOnlySchema } from '../../../../../utils/time-only';
import { writerOf, writerSchema } from '../../../../../utils/user.util';
import { Db } from '../../../../framework/database';
import { TransparenceService } from '../../../../session/transparence/infrastructure/transparence.service';
import { FormationEnum } from '../../../../shared/formation.enum';
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { TypeDeSaisineEnum } from '../../../../shared/type-de-saisine.enum';
import { type OrdreDuJourProgress, ordreDuJourProgressOf } from '../../domain/ordre-du-jour-progress';
import { ORDRE_DU_JOUR_CONTENT_VERSIONS, ordreDuJourContentOf } from '../ordre-du-jour-content';

export const procesVerbalReadinessSchema = z.discriminatedUnion('status', [
  z.object({ status: z.enum(['READY']) }),
  z.object({ status: z.enum(['NEVER_PUBLISHED']) }),
  z.object({
    status: z.enum(['INCOMPLETE']),
    /** all at zero when the procès-verbal rule fails on something these counts do not see */
    propositionsWithoutOutcome: z.number().int(),
    propositionsWithoutRapporteur: z.number().int(),
    propositionsWithUnpublishedRapporteur: z.number().int(),
  }),
]);

export type ProcesVerbalReadiness = z.infer<typeof procesVerbalReadinessSchema>;

@Injectable()
export class OrdreDuJourFinder {
  private readonly logger = new Logger(OrdreDuJourFinder.name);

  constructor(
    private readonly db: Db,

    @Inject(forwardRef(() => TransparenceService))
    private readonly transparences: TransparenceService,
  ) {}

  @Transactional()
  async hasAnyReadyForProcesVerbal(query: {
    affectationVersionId: string;
    sessionId: string;
  }): Promise<boolean> {
    const progress = await this.progressOfFreeOrdresDuJour(query);
    return [...progress.values()].some(({ isReadyForProcesVerbal }) => isReadyForProcesVerbal);
  }

  @Transactional()
  async findProcesVerbalReadiness(query: { sessionId: string }): Promise<Map<string, ProcesVerbalReadiness>> {
    const publishedVersion = await this.transparences.internalFindLastPublishedAffectationVersion({
      sessionId: query.sessionId,
    });
    if (publishedVersion.isNone()) {
      const ordresDuJour = await this.db.tx.ordreDuJour.findMany({
        select: { id: true } satisfies Prisma.OrdreDuJourSelect,
        where: { procesVerbalId: null, sessionId: query.sessionId },
      });
      return new Map(
        ordresDuJour.map(({ id }): [string, ProcesVerbalReadiness] => [id, { status: 'NEVER_PUBLISHED' }]),
      );
    }

    // the very rule the procès-verbal creation checks, so the answer given here never contradicts it
    const progress = await this.progressOfFreeOrdresDuJour({
      affectationVersionId: publishedVersion.id,
      sessionId: query.sessionId,
    });

    return new Map(
      [...progress].map(([id, ordreDuJour]): [string, ProcesVerbalReadiness] => [
        id,
        ordreDuJour.isReadyForProcesVerbal
          ? { status: 'READY' }
          : {
              propositionsWithoutOutcome: ordreDuJour.propositionsWithoutOutcome,
              propositionsWithoutRapporteur: ordreDuJour.propositionsWithoutRapporteur,
              propositionsWithUnpublishedRapporteur: ordreDuJour.propositionsWithUnpublishedRapporteur,
              status: 'INCOMPLETE',
            },
      ]),
    );
  }

  @Transactional()
  async findReadyForProcesVerbal(query: {
    ids?: Set<string>;
    ignoreProcesVerbalId?: string;
    sessionId: string;
  }): Promise<FoundOrdresDuJourDto> {
    const publishedVersion = await this.transparences.internalFindLastPublishedAffectationVersion({
      sessionId: query.sessionId,
    });
    if (publishedVersion.isNone()) return { items: [] };

    const progress = await this.progressOfFreeOrdresDuJour({
      ...query,
      affectationVersionId: publishedVersion.id,
    });
    const readyIds = [...progress].flatMap(([id, { isReadyForProcesVerbal }]) =>
      isReadyForProcesVerbal ? [id] : [],
    );
    if (readyIds.length === 0) return { items: [] };

    return this.find({ id: { in: readyIds }, sessionId: query.sessionId }, query.ids);
  }

  /**
   * the progress of each ordre du jour no procès-verbal holds yet (but the one ignored), read on the version
   * the other documents speak of
   */
  private async progressOfFreeOrdresDuJour(query: {
    affectationVersionId: string;
    ids?: Set<string>;
    ignoreProcesVerbalId?: string;
    sessionId: string;
  }): Promise<Map<string, OrdreDuJourProgress>> {
    const ordresDuJour = await this.db.tx.ordreDuJour.findMany({
      select: {
        id: true,
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: { propositions: { select: { propositionId: true } }, status: true },
        },
      } satisfies Prisma.OrdreDuJourSelect,
      where: {
        id: { in: query.ids ? [...query.ids] : undefined },
        OR: query.ignoreProcesVerbalId
          ? [{ procesVerbalId: null }, { procesVerbalId: query.ignoreProcesVerbalId }]
          : [{ procesVerbalId: null }],
        sessionId: query.sessionId,
      },
    });

    const propositionIdsByOrdreDuJourId = new Map(
      ordresDuJour.map(({ id, versions }) => [
        id,
        (ordreDuJourContentOf(versions)?.propositions ?? []).map(({ propositionId }) => propositionId),
      ]),
    );
    const progress = await this.transparences.internalFindNominationFilesProgress({
      affectationVersionId: query.affectationVersionId,
      nominationFileIds: [...new Set([...propositionIdsByOrdreDuJourId.values()].flat().filter(isDefined))],
    });

    return new Map(
      [...propositionIdsByOrdreDuJourId].map(([id, propositionIds]) => [
        id,
        ordreDuJourProgressOf(
          propositionIds.map((propositionId) =>
            propositionId ? (progress.get(propositionId) ?? null) : null,
          ),
        ),
      ]),
    );
  }

  findAwaitingNoticeDeRestitution(query: {
    ids?: Set<string>;
    ignoreNoticeDeRestitutionId?: string;
  }): Promise<FoundOrdresDuJourDto> {
    return this.find(
      {
        id: { in: query.ids ? Array.from(query.ids) : undefined },
        noticesDeRestitution: {
          none: {
            noticeDeRestitution: { pdfId: { not: null } },
            noticeDeRestitutionId: { not: query.ignoreNoticeDeRestitutionId },
          },
        },
      },
      query.ids,
    );
  }

  @Transactional()
  private async find(where: Prisma.OrdreDuJourWhereInput, ids?: Set<string>): Promise<FoundOrdresDuJourDto> {
    const size = ids?.size ?? 0;
    if (size > 32_000) {
      this.logger.error(`${size} params provided, max 32,000`);
      throw new InternalServerErrorException();
    }

    const found = await this.db.tx.ordreDuJour.findMany({
      select: {
        formation: true,
        id: true,
        noticesDeRestitution: {
          select: {
            noticeDeRestitution: {
              select: {
                date: true,
                endTime: true,
                hasRenunciation: true,
                id: true,
                membres: { select: { isAbsent: true, membreId: true } },
                pdfId: true,
                presidentDeSeanceFirstName: true,
                presidentDeSeanceLastName: true,
                representantDsjId: true,
                secretaireDeSeanceId: true,
                time: true,
              },
            },
          },
        },
        procesVerbalId: true,
        sessionId: true,
        sessionName: true,
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: {
            author: { select: { firstName: true, id: true, lastName: true } },
            createdAt: true,
            date: true,
            presidentDeSeanceFirstName: true,
            presidentDeSeanceId: true,
            presidentDeSeanceLastName: true,
            sessionMeetingDate: true,
            status: true,
            validatedAt: true,
            validator: { select: { firstName: true, id: true, lastName: true } },
          },
        },
      } satisfies Prisma.OrdreDuJourSelect,
      where,
    });

    const items = found
      .flatMap(({ versions, noticesDeRestitution, ...ordreDuJour }) => {
        const published = ordreDuJourContentOf(versions);
        if (!published) return [];

        const [draftNoticesDeRestitution, [validatedNoticeDeRestitution]] = partition(
          noticesDeRestitution.map(({ noticeDeRestitution }) => noticeDeRestitution),
          ({ pdfId }) => pdfId === null,
        );
        return [{ ...ordreDuJour, draftNoticesDeRestitution, published, validatedNoticeDeRestitution }];
      })
      .sort((a, b) => a.published.date.getTime() - b.published.date.getTime());

    if (ids && items.length !== ids.size) {
      const foundIds = new Set(items.map(({ id }) => id));
      const missing = ids.difference(foundIds);

      this.logger.warn(`Ordres du jour not found: ${Array.from(missing).join(', ')}`);
    }

    const sessionIds = new Set(items.map(({ sessionId }) => sessionId));
    const sessions = await this.transparences.internalFindSessions({ sessionIds: [...sessionIds] });
    if (sessions.size !== sessionIds.size) throw new NotFoundException();
    const comments = await this.transparences.internalFindComments({ sessionIds: [...sessionIds] });

    return {
      items: items.map((item) => ({
        id: item.id,
        /** @deprecated */
        presidentDeSeanceId: item.published.presidentDeSeanceId,

        presidentDeSeance: {
          id: item.published.presidentDeSeanceId,
          lastName: item.published.presidentDeSeanceLastName,
          firstName: item.published.presidentDeSeanceFirstName,
        },

        date: DateOnly.fromUtcDate(item.published.date).toJson(),
        session: {
          id: item.sessionId,
          name: item.sessionName,
          typeDeSaisine: sessions.get(item.sessionId)!.typeDeSaisine,
          date: sessions.get(item.sessionId)!.date.toJson(),
          comment: comments.get(item.sessionId) ?? null,
        },
        formation: prismaFormationEnumToFormationEnum(item.formation),
        sessionMeetingDate: DateOnly.fromUtcDate(item.published.sessionMeetingDate).toJson(),
        createdAt: item.published.createdAt.toISOString(),
        createdBy: writerOf(item.published.author),
        validatedAt: item.published.validatedAt?.toISOString() ?? null,
        validatedBy: writerOf(item.published.validator),
        procesVerbalId: item.procesVerbalId,
        draftNoticesDeRestitution: item.draftNoticesDeRestitution.map((noticeDeRestitution) => ({
          id: noticeDeRestitution.id,
          date: DateOnly.fromUtcDate(noticeDeRestitution.date).toJson(),
          startTime: dateToTimeOnly(noticeDeRestitution.time),
          presidentDeSeance: {
            firstName: noticeDeRestitution.presidentDeSeanceFirstName,
            lastName: noticeDeRestitution.presidentDeSeanceLastName,
          },
        })),
        noticeDeRestitution: item.validatedNoticeDeRestitution
          ? {
              id: item.validatedNoticeDeRestitution.id,
              date: DateOnly.fromUtcDate(item.validatedNoticeDeRestitution.date).toJson(),
              startTime: dateToTimeOnly(item.validatedNoticeDeRestitution.time),
              endTime: item.validatedNoticeDeRestitution.endTime
                ? dateToTimeOnly(item.validatedNoticeDeRestitution.endTime)
                : null,
              secretaireDeSeanceId: item.validatedNoticeDeRestitution.secretaireDeSeanceId,
              representantDsjId: item.validatedNoticeDeRestitution.representantDsjId?.toString() ?? null,
              absentMembres: item.validatedNoticeDeRestitution.membres.flatMap((m) =>
                m.isAbsent ? [m.membreId] : [],
              ),
              hasRenunciation: item.validatedNoticeDeRestitution.hasRenunciation,
            }
          : null,
      })),
    };
  }
}

export class FoundOrdresDuJourDto extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        id: z.string(),
        date: dateOnlyJsonSchema,
        sessionMeetingDate: dateOnlyJsonSchema,
        formation: z.enum(FormationEnum),
        presidentDeSeance: z.object({
          id: z.string().nullable(),
          firstName: z.string(),
          lastName: z.string(),
        }),
        createdAt: z.iso.datetime(),
        createdBy: writerSchema,
        validatedAt: z.iso.datetime().nullable(),
        validatedBy: writerSchema,
        procesVerbalId: z.string().nullable(),
        session: z.object({
          id: z.string(),
          name: z.string(),
          typeDeSaisine: z.enum(TypeDeSaisineEnum),
          date: dateOnlyJsonSchema,
          /** the default comment of its session in a notice */
          comment: z.string().nullable(),
        }),
        draftNoticesDeRestitution: z.array(
          z.object({
            id: z.string(),
            date: dateOnlyJsonSchema,
            startTime: timeOnlySchema,
            presidentDeSeance: z.object({ firstName: z.string(), lastName: z.string() }),
          }),
        ),
        /** the validated notice, the only one that holds the ordre du jour for good */
        noticeDeRestitution: z
          .object({
            id: z.string(),
            date: dateOnlyJsonSchema,
            startTime: timeOnlySchema,
            endTime: timeOnlySchema.nullable(),
            hasRenunciation: z.boolean(),
            secretaireDeSeanceId: z.string().nullable(),
            representantDsjId: z.string().nullable(),
            absentMembres: z.array(z.string()),
          })
          .nullable(),
      }),
    ),
  }),
) {}
