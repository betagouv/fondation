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

export const officialReportReadinessSchema = z.discriminatedUnion('status', [
  z.object({ status: z.enum(['READY']) }),
  z.object({ status: z.enum(['NEVER_PUBLISHED']) }),
  z.object({
    status: z.enum(['INCOMPLETE']),
    /** all at zero when the report rule fails on something these counts do not see */
    filesWithoutOutcome: z.number().int(),
    filesWithoutRapporteur: z.number().int(),
    filesWithUnpublishedRapporteur: z.number().int(),
  }),
]);

export type OfficialReportReadiness = z.infer<typeof officialReportReadinessSchema>;

@Injectable()
export class OrdreDuJourFinder {
  private readonly logger = new Logger(OrdreDuJourFinder.name);

  constructor(
    private readonly db: Db,

    @Inject(forwardRef(() => TransparenceService))
    private readonly transparences: TransparenceService,
  ) {}

  @Transactional()
  async hasAnyReportableInOfficialReport(query: {
    affectationVersionId: string;
    sessionId: string;
  }): Promise<boolean> {
    const progress = await this.progressOfFreeOrdresDuJour(query);
    return [...progress.values()].some(({ isReportable }) => isReportable);
  }

  @Transactional()
  async findOfficialReportReadiness(query: {
    sessionId: string;
  }): Promise<Map<string, OfficialReportReadiness>> {
    const publishedVersion = await this.transparences.internalFindLastPublishedAffectationVersion({
      sessionId: query.sessionId,
    });
    if (publishedVersion.isNone()) {
      const ordresDuJour = await this.db.tx.ordreDuJour.findMany({
        select: { id: true } satisfies Prisma.OrdreDuJourSelect,
        where: { officialReportId: null, sessionId: query.sessionId },
      });
      return new Map(
        ordresDuJour.map(({ id }): [string, OfficialReportReadiness] => [id, { status: 'NEVER_PUBLISHED' }]),
      );
    }

    // the very rule the report creation checks, so the answer given here never contradicts it
    const progress = await this.progressOfFreeOrdresDuJour({
      affectationVersionId: publishedVersion.id,
      sessionId: query.sessionId,
    });

    return new Map(
      [...progress].map(([id, ordreDuJour]): [string, OfficialReportReadiness] => [
        id,
        ordreDuJour.isReportable
          ? { status: 'READY' }
          : {
              filesWithoutOutcome: ordreDuJour.filesWithoutOutcome,
              filesWithoutRapporteur: ordreDuJour.filesWithoutRapporteur,
              filesWithUnpublishedRapporteur: ordreDuJour.filesWithUnpublishedRapporteur,
              status: 'INCOMPLETE',
            },
      ]),
    );
  }

  @Transactional()
  async findReportableInOfficialReport(query: {
    ids?: Set<string>;
    ignoreOfficialReportId?: string;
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
    const reportableIds = [...progress].flatMap(([id, { isReportable }]) => (isReportable ? [id] : []));
    if (reportableIds.length === 0) return { items: [] };

    return this.find({ id: { in: reportableIds }, sessionId: query.sessionId }, query.ids);
  }

  /**
   * the progress of each ordre du jour no official report holds yet (but the one ignored), read on the version
   * the other documents speak of
   */
  private async progressOfFreeOrdresDuJour(query: {
    affectationVersionId: string;
    ids?: Set<string>;
    ignoreOfficialReportId?: string;
    sessionId: string;
  }): Promise<Map<string, OrdreDuJourProgress>> {
    const ordresDuJour = await this.db.tx.ordreDuJour.findMany({
      select: {
        id: true,
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: { nominationFiles: { select: { nominationFileId: true } }, status: true },
        },
      } satisfies Prisma.OrdreDuJourSelect,
      where: {
        id: { in: query.ids ? [...query.ids] : undefined },
        OR: query.ignoreOfficialReportId
          ? [{ officialReportId: null }, { officialReportId: query.ignoreOfficialReportId }]
          : [{ officialReportId: null }],
        sessionId: query.sessionId,
      },
    });

    const fileIdsByOrdreDuJourId = new Map(
      ordresDuJour.map(({ id, versions }) => [
        id,
        (ordreDuJourContentOf(versions)?.nominationFiles ?? []).map(
          ({ nominationFileId }) => nominationFileId,
        ),
      ]),
    );
    const progress = await this.transparences.internalFindNominationFilesProgress({
      affectationVersionId: query.affectationVersionId,
      nominationFileIds: [...new Set([...fileIdsByOrdreDuJourId.values()].flat().filter(isDefined))],
    });

    return new Map(
      [...fileIdsByOrdreDuJourId].map(([id, fileIds]) => [
        id,
        ordreDuJourProgressOf(fileIds.map((fileId) => (fileId ? (progress.get(fileId) ?? null) : null))),
      ]),
    );
  }

  findAwaitingPresentationPlan(query: {
    ids?: Set<string>;
    ignorePlanId?: string;
  }): Promise<FoundOrdresDuJourDto> {
    return this.find(
      {
        id: { in: query.ids ? Array.from(query.ids) : undefined },
        justicePresentationPlans: {
          none: { plan: { pdfId: { not: null } }, planId: { not: query.ignorePlanId } },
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
        justicePresentationPlans: {
          select: {
            plan: {
              select: {
                date: true,
                endTime: true,
                hasRenunciation: true,
                id: true,
                justiceDepartmentContactId: true,
                membres: { select: { isAbsent: true, membreId: true } },
                pdfId: true,
                presidentDeSeanceFirstName: true,
                presidentDeSeanceLastName: true,
                secretaireDeSeanceId: true,
                time: true,
              },
            },
          },
        },
        officialReportId: true,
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
      .flatMap(({ versions, justicePresentationPlans, ...ordreDuJour }) => {
        const published = ordreDuJourContentOf(versions);
        if (!published) return [];

        const [draftPlans, [validatedPlan]] = partition(
          justicePresentationPlans.map(({ plan }) => plan),
          ({ pdfId }) => pdfId === null,
        );
        return [{ ...ordreDuJour, draftPlans, published, validatedPlan }];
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
        officialReportId: item.officialReportId,
        draftPresentationPlans: item.draftPlans.map((plan) => ({
          id: plan.id,
          date: DateOnly.fromUtcDate(plan.date).toJson(),
          startTime: dateToTimeOnly(plan.time),
          presidentDeSeance: {
            firstName: plan.presidentDeSeanceFirstName,
            lastName: plan.presidentDeSeanceLastName,
          },
        })),
        presentationPlan: item.validatedPlan
          ? {
              id: item.validatedPlan.id,
              date: DateOnly.fromUtcDate(item.validatedPlan.date).toJson(),
              startTime: dateToTimeOnly(item.validatedPlan.time),
              endTime: item.validatedPlan.endTime ? dateToTimeOnly(item.validatedPlan.endTime) : null,
              secretaireDeSeanceId: item.validatedPlan.secretaireDeSeanceId,
              justiceContactId: item.validatedPlan.justiceDepartmentContactId?.toString() ?? null,
              absentMembres: item.validatedPlan.membres.flatMap((m) => (m.isAbsent ? [m.membreId] : [])),
              hasRenunciation: item.validatedPlan.hasRenunciation,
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
        officialReportId: z.string().nullable(),
        session: z.object({
          id: z.string(),
          name: z.string(),
          typeDeSaisine: z.enum(TypeDeSaisineEnum),
          date: dateOnlyJsonSchema,
          /** the default comment of its session in a notice */
          comment: z.string().nullable(),
        }),
        draftPresentationPlans: z.array(
          z.object({
            id: z.string(),
            date: dateOnlyJsonSchema,
            startTime: timeOnlySchema,
            presidentDeSeance: z.object({ firstName: z.string(), lastName: z.string() }),
          }),
        ),
        /** the validated notice, the only one that holds the ordre du jour for good */
        presentationPlan: z
          .object({
            id: z.string(),
            date: dateOnlyJsonSchema,
            startTime: timeOnlySchema,
            endTime: timeOnlySchema.nullable(),
            hasRenunciation: z.boolean(),
            secretaireDeSeanceId: z.string().nullable(),
            justiceContactId: z.string().nullable(),
            absentMembres: z.array(z.string()),
          })
          .nullable(),
      }),
    ),
  }),
) {}
