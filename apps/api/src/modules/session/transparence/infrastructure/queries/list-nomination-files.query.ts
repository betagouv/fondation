import assert from 'node:assert';

import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { PrismaPrioriteEnum } from '../../../../../generated/prisma/enums';
import {
  listNominationFilesCountRawQuery,
  listNominationFilesRawQuery,
} from '../../../../../generated/prisma/sql';
import { auditionScheduleSchema } from '../../../../../utils/audition-schedule';
import { DateOnly, dateOnlyJsonSchema } from '../../../../../utils/date-only';
import { toFullTextQuery } from '../../../../../utils/fulltext-search';
import { isDefined } from '../../../../../utils/is-defined';
import { partition } from '../../../../../utils/iterables';
import { privateContentSchema } from '../../../../../utils/personal-content';
import { timeOnlySchema } from '../../../../../utils/time-only';
import { lastChangeSchema } from '../../../../../utils/user.util';
import { DocsService } from '../../../../docs/docs.service';
import { Db } from '../../../../framework/database';
import { createPaginatedZodDto, paginate, Pagination } from '../../../../framework/pagination';
import { Sortable } from '../../../../framework/sorting';
import { proposedMagistratName } from '../../../../magistrat/domain/magistrat-name';
import { type ExcludingMembre, MembresService } from '../../../../membres';
import { ObservationFollowUp } from '../../../../observation/domain/observation-follow-up';
import { ObservationService } from '../../../../observation/observation.service';
import { FormationEnum } from '../../../../shared/formation.enum';
import { GradeEnum } from '../../../../shared/grade.enum';
import {
  priorityEnumToPrismaPrioriteEnum,
  prismaPrioriteEnumToPriorityEnum,
} from '../../../../shared/mappers/priorite.mapper';
import { NominationFileLockEnum } from '../../../../shared/nomination-file-lock.enum';
import {
  NominationFileOutcome,
  NominationFileOutcomeEnum,
} from '../../../../shared/nomination-file-outcome.enum';
import {
  AUDITION_REQUIREMENTS,
  expectedRapporteursCount,
} from '../../../../shared/policies/auditioned-position.policy';
import * as nominationFilesPolicies from '../../../../shared/policies/nomination-file.policies';
import {
  type Impersonation,
  PERSONAL_CONTENT_VISIBILITIES,
  personalContentVisibility,
  type PersonalContentVisibility,
} from '../../../../shared/policies/personal-content.policies';
import { canReadSession } from '../../../../shared/policies/session.policies';
import {
  canReadSummary,
  canWriteSummary,
  summaryVisibility,
} from '../../../../shared/policies/summary.policies';
import { PriorityEnum } from '../../../../shared/priority.enum';
import { isSecretariat, type RoleEnum } from '../../../../shared/role.enum';
import { excludedJuridictionConflicts } from '../../domain/excluded-juridiction-conflicts';
import {
  type FileRapporteurs,
  NON_AFFECTABLE_REASONS,
  NON_DEPORTABLE_REASONS,
  nonAffectableMembres,
  nonDeportableMembres,
  RAPPORTEUR_WARNING_REASONS,
  rapporteurWarnings,
} from '../../domain/membre-deport';
import {
  NOMINATION_SESSION_FILE_STATUSES,
  transparenceFileStatus,
} from '../../domain/session-transparence-file-status';
import { ListNominationFilesQueryDto, MembreDeporteSchema } from '../dtos/nomination-file.dto';
import { AffectationVersionFinder, OptionalAffectationVersion } from '../finders/affectation-version.finder';
import { AuditionsSeenFinder } from '../finders/auditions-seen.finder';
import { MagistratExcludedMembresFinder } from '../finders/magistrat-excluded-membres.finder';
import { MembresDeportesFinder } from '../finders/membres-deportes.finder';
import { NominationFileCommentChangesFinder } from '../finders/nomination-file-comment-changes.finder';
import { NominationFileJuridictionsFinder } from '../finders/nomination-file-juridictions.finder';
import { SessionReportedFilesFinder } from '../finders/session-reported-files.finder';

@Injectable()
export class ListNominationFilesQuery {
  constructor(
    private readonly auditionsSeen: AuditionsSeenFinder,
    private readonly commentChanges: NominationFileCommentChangesFinder,
    private readonly db: Db,
    private readonly versionFinder: AffectationVersionFinder,
    private readonly juridictionsFinder: NominationFileJuridictionsFinder,
    private readonly membres: MembresService,
    private readonly membresDeportesFinder: MembresDeportesFinder,
    private readonly magistratExcludedMembresFinder: MagistratExcludedMembresFinder,

    @Inject(forwardRef(() => DocsService))
    private readonly docs: DocsService,
    private readonly reportedFiles: SessionReportedFilesFinder,
    @Inject(forwardRef(() => ObservationService))
    private readonly observations: ObservationService,
  ) {}

  async handle(query: {
    pagination: Pagination;
    sessionId: string;
    sorting: Sortable<ListNominationFilesQueryDto>;
    user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum };
    filters: {
      missingEvaluation: boolean | undefined;
      nominationFileIds: readonly string[] | undefined;
      outcomes: readonly (NominationFileOutcomeEnum | null)[];
      priorities: readonly (PriorityEnum | null)[];
      rapporteurIds: readonly (string | null)[];
      search: string | null;
    };
  }): Promise<PaginatedNominationFiles> {
    const nominationFileIds = query.filters.nominationFileIds ? [...query.filters.nominationFileIds] : null;

    const [totalCount, items] = await this.db.withTransaction(async () => {
      const session = await this.findVisibleSession(query);
      if (!session) return [0, [] as NominationFileAffectationItem[]] as const;

      const where = ListNominationFilesQuery.filtersToPrismaWhere(
        query.filters,
        await this.lastVersion(query),
      );

      const [{ count: txCount } = { count: 0n }] = await this.db.tx.$queryRawTyped(
        listNominationFilesCountRawQuery(
          where.versionId ?? null,
          where.priorities,
          where.hasNoPriorities,
          where.rapporteurIds,
          where.hasNoRapporteurs,
          where.outcomes,
          where.hasNoOutcome,
          where.search,
          query.sessionId,
          where.missingEvaluation,
          nominationFileIds,
        ),
      );

      return [
        Number(txCount ?? 0n),
        await this.loadFiles({
          nominationFileIds,
          pagination: query.pagination,
          session,
          sessionId: query.sessionId,
          sorting: query.sorting,
          user: query.user,
          where,
        }),
      ] as const;
    });

    return paginate({ items, pagination: query.pagination, totalCount });
  }

  /** @internal */
  async detail(query: {
    nominationFileId: string;
    sessionId: string;
    user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum };
  }): Promise<NominationFileAffectationItem | null> {
    const [file] = await this.db.withTransaction(async () => {
      const session = await this.findVisibleSession(query);
      if (!session) return [];

      return this.loadFiles({
        nominationFileIds: [query.nominationFileId],
        pagination: { limit: 1, page: 1 },
        session,
        sessionId: query.sessionId,
        sorting: { sortBy: undefined, sortDesc: false },
        user: query.user,
        where: ListNominationFilesQuery.filtersToPrismaWhere(
          { outcomes: [], priorities: [], rapporteurIds: [], search: null },
          await this.lastVersion(query),
        ),
      });
    });

    return file ?? null;
  }

  private async findVisibleSession(query: { sessionId: string; user: { role: RoleEnum } }) {
    const session = await this.db.tx.session.findFirst({
      select: { archivedAt: true, formation: true } satisfies Prisma.SessionSelect,
      where: { deletedAt: null, id: query.sessionId },
    });

    return session && canReadSession(session, query.user) ? session : null;
  }

  private lastVersion(query: { sessionId: string; user: { role: RoleEnum } }) {
    return isSecretariat(query.user.role)
      ? this.versionFinder.last({ sessionId: query.sessionId })
      : this.versionFinder.lastPublished({ sessionId: query.sessionId });
  }

  private async loadFiles(query: {
    nominationFileIds: string[] | null;
    pagination: { limit: number; page: number };
    session: { archivedAt: Date | null; formation: FormationEnum };
    sessionId: string;
    sorting: Sortable<ListNominationFilesQueryDto>;
    user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum };
    where: NominationFilesWhere;
  }): Promise<NominationFileAffectationItem[]> {
    const { where } = query;

    const txFiles = await this.db.tx
      .$queryRawTyped(
        listNominationFilesRawQuery(
          where.versionId ?? null,
          query.user.id,
          query.pagination.limit,
          (query.pagination.page - 1) * query.pagination.limit,
          where.priorities,
          where.hasNoPriorities,
          where.rapporteurIds,
          where.hasNoRapporteurs,
          where.outcomes,
          where.hasNoOutcome,
          where.search,
          query.sorting.sortBy ?? null,
          query.sorting.sortDesc ? 'desc' : 'asc',
          query.sessionId,
          query.nominationFileIds,
          where.missingEvaluation,
        ),
      )
      .then((list) => RawListedNominationFiles.parseAsync(list));

    const nominationFileIds = new Set(txFiles.map(({ id }) => id));
    const linkedDocs = await this.docs.internalFindNominationFilesLinkedDocs({ nominationFileIds });
    const reportedFileIds = await this.reportedFiles.find({ nominationFileIds });
    const auditions = await this.auditionsSeen.findNominationFiles({
      nominationFileIds: [...nominationFileIds],
      role: query.user.role,
    });
    const observations = await this.observations.internalFindNominationFilesObservations({
      nominationFileIds,
      userId: query.user.id,
    });
    const observantAuditions = await this.auditionsSeen.findObservants({
      magistratIds: [
        ...new Set([...observations.values()].flatMap((list) => list.map(({ magistrat }) => magistrat.id))),
      ],
      role: query.user.role,
      sessionId: query.sessionId,
    });

    const juridictions = await this.juridictionsFinder.find({
      nominationFileIds: [...nominationFileIds],
    });
    const membresDeportes = await this.membresDeportesFinder.find({ nominationFileIds });
    // a personal tie stays with the secretariat: this route is open to the membres too
    const magistratExcludedMembres = isSecretariat(query.user.role)
      ? await this.magistratExcludedMembresFinder.findIds({ nominationFileIds })
      : new Map<string, ReadonlySet<string>>();
    const commentChanges = await this.commentChanges.findLast({ nominationFileIds: [...nominationFileIds] });
    const rapporteurs = isSecretariat(query.user.role)
      ? await this.versionFinder.findPublishedAndLatestRapporteurs({
          nominationFileIds: [...nominationFileIds],
        })
      : new Map<string, FileRapporteurs>();
    const excludingMembres = isSecretariat(query.user.role)
      ? await this.membres.internalFindExcludingMembres({
          formations: ['COMMUN', query.session.formation],
          juridictionIds: [
            ...new Set(
              [...juridictions.values()].flatMap(({ current, targeted }) =>
                [current?.id, targeted?.id].filter(isDefined),
              ),
            ),
          ],
        })
      : new Map<string, ExcludingMembre[]>();

    const isArchived = !!query.session.archivedAt;

    const files = txFiles.map((file) => ({
      ...file,
      juridictions: juridictions.get(file.id) ?? { current: null, targeted: null },
      lockedReason: nominationFilesPolicies.nominationFileLock(
        { isReported: reportedFileIds.has(file.id) },
        { isArchived },
      ),
      status: transparenceFileStatus({ docs: linkedDocs.get(file.id) ?? [] }),
    }));

    return files.map((x): NominationFileAffectationItem => {
      const affectability = {
        assignedIds: rapporteurs.get(x.id)?.latestIds ?? new Set<string>(),
        magistratExcludedIds: magistratExcludedMembres.get(x.id) ?? new Set<string>(),
      };
      const auditionedPosition = {
        detectedJuridictionId: x.detectedJuridictionId ?? null,
        detectedJuridictionType: x.detectedJuridictionType ?? null,
        detectedTargetedFunctionId: x.detectedTargetedFunctionId ?? null,
        targetedPosition: x.targetedPosition,
      };

      const audition = auditions.get(x.id);
      assert.ok(audition, `no audition seen for the nomination file ${x.id}`);
      // an erased complement no longer exists: there is no change left to date
      const changeOfComment = x.comment ? commentChanges.get(x.id) : undefined;

      return {
        ...audition,
        canUpdate: nominationFilesPolicies.canUpdateNominationFile(x, query.user),
        canScheduleAudition: nominationFilesPolicies.canScheduleAudition(x, { isArchived }),
        comment: x.comment,
        commentLastChange: changeOfComment
          ? nominationFilesPolicies.sgCommentChangeSeenBy(changeOfComment, query.user)
          : null,
        content: {
          dateDeNaissance: DateOnly.fromOptionalUtcDate(x.birthDate)?.toJson() ?? null,
          dateEchéance: DateOnly.fromOptionalUtcDate(x.dueDate)?.toJson() ?? null,
          datePassageAuGrade: DateOnly.fromOptionalUtcDate(x.lastRankingDate)?.toJson() ?? null,
          datePriseDeFonctionPosteActuel: DateOnly.fromOptionalUtcDate(x.lastPositionDate)?.toJson() ?? null,
          detectedMagistratId: x.detectedMagistratId ?? null,
          grade: x.grade as GradeEnum,
          gradeCible: x.targetedGrade as GradeEnum,
          historique: x.biography,
          informationCarrière: null,
          juridictions: x.juridictions,
          lockedReason: x.lockedReason,
          nomMagistrat: proposedMagistratName(x),
          numeroDeDossier: x.number,
          observants: x.observers,
          outcome: x.outcome
            ? {
                comment: NominationFileOutcome.commentSeenBy({
                  comment: x.outcomeComment,
                  role: query.user.role,
                }),
                value: x.outcome as NominationFileOutcomeEnum,
              }
            : null,
          posteActuel: x.currentPosition,
          posteCible: x.targetedPosition,
          rang: x.rank,
          status: {
            dates: x.status.dates.map((date) => DateOnly.fromUtcDate(date).toJson()),
            value: x.status.value,
          },
          version: 2,
        },
        excludedJuridictionConflicts: excludedJuridictionConflicts(x.juridictions, excludingMembres),
        expectedRapporteursCount: expectedRapporteursCount(auditionedPosition),
        hasAttachment: x.hasAttachment,
        id: x.id,
        isArchived,
        juridictionSheetRequired: nominationFilesPolicies.juridictionSheetRequired(x, query.user),
        memo: ListNominationFilesQuery.memoOf(
          nominationFilesPolicies.membreMemoVisibility(
            { rapporteurIds: x.rapporteurs.map(({ user }) => user.id) },
            query.user,
          ),
          x.membreMemo,
        ),
        missingEvaluation: x.missingEvaluation,
        missingEvaluationComment: x.missingEvaluationComment,
        nonAffectableMembres: nonAffectableMembres({
          ...affectability,
          deporteIds: new Set(membresDeportes.get(x.id)?.map(({ id }) => id)),
          magistratExcludedIds: nominationFilesPolicies.canUpdateNominationFile(x, query.user)
            ? affectability.magistratExcludedIds
            : new Set(),
        }),
        nonDeportableMembres: nominationFilesPolicies.canUpdateNominationFile(x, query.user)
          ? nonDeportableMembres(rapporteurs.get(x.id) ?? { latestIds: new Set(), publishedIds: new Set() })
          : [],
        observations: (observations.get(x.id) ?? []).map((obs) => ({
          audition: observantAuditions.get(obs.magistrat.id) ?? null,
          date: DateOnly.fromUtcDate(obs.dateReception).toJson(),
          followUp: obs.followUp,
          hasDescription: !!obs.description.trim(),
          hasUserComment: personalContentVisibility(query.user) === 'VISIBLE' && obs.hasUserComment,
          id: obs.id,
          magistrat: obs.magistrat,
        })),
        priorities: x.priorities.map(prismaPrioriteEnumToPriorityEnum),
        membresDeportes: membresDeportes.get(x.id) ?? [],
        rapporteurWarnings: rapporteurWarnings(affectability),
        rapporteurs: x.rapporteurs.map(({ user: { id, firstName, lastName } }) => ({
          firstName,
          id,
          lastName,
        })),
        summary: x.summary
          ? {
              canRead: canReadSummary(
                { authorId: x.summary.authorId, readerIds: x.summary.readers },
                query.user,
              ),
              canWrite: canWriteSummary(x.summary, query.user),
              id: x.id,
              visibility: summaryVisibility({ readerIds: x.summary.readers }, query.user),
            }
          : null,
      };
    });
  }

  private static memoOf(
    visibility: PersonalContentVisibility | null,
    memo: string | null,
  ): z.infer<typeof MemoSchema> | null {
    switch (visibility) {
      case null:
        return null;
      case 'PRIVATE':
        return { visibility };
      case 'VISIBLE':
        return { value: memo || null, visibility };
    }
  }

  private static filtersToPrismaWhere(
    filters: {
      missingEvaluation?: boolean | undefined;
      outcomes: readonly (NominationFileOutcomeEnum | null)[];
      priorities: readonly (PriorityEnum | null)[];
      rapporteurIds: readonly (string | null)[];
      search: string | null;
    },
    lastVersion: OptionalAffectationVersion,
  ): NominationFilesWhere {
    const [hasNoRapporteurs, rapporteurIds] = partition(filters.rapporteurIds, (x) => x === null);
    const [hasNoPriorities, priorities] = partition(filters.priorities, (x) => x === null);
    const [hasNoOutcome, outcomes] = partition(filters.outcomes, (x) => x === null);

    return {
      hasNoOutcome: hasNoOutcome.length > 0,
      hasNoPriorities: hasNoPriorities.length > 0,
      hasNoRapporteurs: hasNoRapporteurs.length > 0,
      missingEvaluation: filters.missingEvaluation ?? null,
      outcomes: outcomes.length > 0 ? outcomes : null,
      priorities: priorities.length > 0 ? priorities.map(priorityEnumToPrismaPrioriteEnum) : null,
      rapporteurIds: rapporteurIds.length > 0 ? rapporteurIds : null,
      search: filters.search?.trim() ? toFullTextQuery(filters.search) : null,
      versionId: lastVersion.optionalId,
    };
  }
}

type NominationFilesWhere = {
  hasNoOutcome: boolean;
  hasNoPriorities: boolean;
  hasNoRapporteurs: boolean;
  missingEvaluation: boolean | null;
  outcomes: NominationFileOutcomeEnum[] | null;
  priorities: PrismaPrioriteEnum[] | null;
  rapporteurIds: string[] | null;
  search: string | null;
  versionId: string | undefined;
};

const JuridictionSchema = z.object({ id: z.string(), label: z.string().nullable() });

const NominationFileContentSchema = z.object({
  // open api generator does not support z.literal (json schema const)
  version: z.number().min(2).max(2).meta({ example: 2, description: 'always 2' }),
  nomMagistrat: z.string(),
  numeroDeDossier: z.number().nullable(),
  dateEchéance: dateOnlyJsonSchema.nullable(),
  grade: z.enum(GradeEnum).nullable(),
  posteActuel: z.string().nullable(),
  posteCible: z.string().nullable(),
  gradeCible: z.enum(GradeEnum),
  rang: z.string().nullable(),
  dateDeNaissance: dateOnlyJsonSchema.nullable(),
  historique: z.string().nullable(),
  observants: z.array(z.string()).nullable(),
  datePassageAuGrade: dateOnlyJsonSchema.nullable(),
  datePriseDeFonctionPosteActuel: dateOnlyJsonSchema.nullable(),
  informationCarrière: z.string().nullable(),
  juridictions: z.object({
    current: JuridictionSchema.nullable(),
    targeted: JuridictionSchema.nullable(),
  }),
  detectedMagistratId: z.string().nullable(),
  outcome: z
    .object({
      value: z.enum(NominationFileOutcome.enum),
      comment: z.string().nullable(),
    })
    .nullable(),

  lockedReason: z.enum(NominationFileLockEnum).nullable(),
  status: z.object({
    value: z.enum(NOMINATION_SESSION_FILE_STATUSES),
    dates: z.array(dateOnlyJsonSchema),
  }),
});

const RawListedNominationFiles = z.array(
  z.object({
    id: z.uuid(),
    priorities: z.array(z.enum(PrismaPrioriteEnum)).transform((x) => x.map(prismaPrioriteEnumToPriorityEnum)),
    comment: z.string().nullable(),
    biography: z.string().nullable(),
    birthDate: z.date().nullable(),
    currentPosition: z.string().nullable(),
    grade: z.enum(GradeEnum),
    lastPositionDate: z.date().nullable(),
    lastRankingDate: z.date().nullable(),
    name: z.string(),
    number: z.number().int().gt(0),
    observers: z.array(z.string()),
    rank: z.string().nullable(),
    targetedPosition: z.string().nullable(),
    targetedGrade: z.enum(GradeEnum).nullable(),
    dueDate: z.date().nullable(),
    outcome: z.enum(NominationFileOutcome.enum).nullable(),
    outcomeComment: z.string().nullable(),
    alertHidden: z.boolean(),
    missingEvaluation: z.boolean(),
    missingEvaluationComment: z.string().nullable(),
    detectedJuridictionId: z.string().nullable(),
    detectedJuridictionType: z.string().nullable(),
    detectedTargetedFunctionId: z.string().nullable(),
    detectedMagistratId: z.string().nullable(),
    detectedMagistrat: z
      .object({ firstName: z.string(), lastName: z.string(), marriedName: z.string().nullable() })
      .nullable(),
    hasAttachment: z.boolean(),
    hasJuridictionSheet: z.boolean(),
    queryRank: z.number().nullable(),

    membreMemo: z.string().nullable(),

    rapporteurs: z
      .array(
        z.object({
          user: z.object({
            id: z.uuid(),
            firstName: z.string(),
            lastName: z.string(),
          }),
        }),
      )
      .nullish()
      .transform((x) => x ?? []),

    summary: z
      .object({
        authorId: z.string(),
        readers: z
          .array(z.string())
          .nullish()
          .transform((x) => x ?? []),
      })
      .nullable(),
  }),
);

const MemoSchema = z.discriminatedUnion('visibility', [
  privateContentSchema,
  z.object({ visibility: z.literal('VISIBLE'), value: z.string().nullable() }),
]);

const NominationFileAffectationItemSchema = z.object({
  id: z.string(),
  isArchived: z.boolean(),
  priorities: z.array(z.enum(PriorityEnum)),
  content: NominationFileContentSchema,
  comment: z.string().nullable(),
  commentLastChange: lastChangeSchema.nullable(),
  canScheduleAudition: z.boolean(),
  canUpdate: z.boolean().meta({
    description:
      'updating the membres déportés, defining the outcome, affecting rapporteurs and priorities, updating the missing evaluation or the attachments, hiding the juridiction sheet alert',
  }),
  auditionDate: dateOnlyJsonSchema.nullable(),
  auditionRequired: z.boolean(),
  auditionRequirement: z.enum(AUDITION_REQUIREMENTS).nullable(),
  auditionTime: timeOnlySchema.nullable(),
  excludedJuridictionConflicts: z
    .array(
      z.object({
        juridiction: JuridictionSchema,
        membre: z.object({ id: z.string(), firstName: z.string(), lastName: z.string() }),
      }),
    )
    .meta({
      description:
        'the membres of the session formation, deactivated ones included, who excluded the current or the targeted juridiction; empty outside the secretariat',
    }),
  expectedRapporteursCount: z.number().nullable(),
  missingEvaluation: z.boolean(),
  missingEvaluationComment: z.string().nullable(),
  nonAffectableMembres: z.array(z.object({ id: z.string(), reason: z.enum(NON_AFFECTABLE_REASONS) })),
  nonDeportableMembres: z
    .array(z.object({ id: z.string(), reason: z.enum(NON_DEPORTABLE_REASONS) }))
    .meta({ description: 'empty when the user cannot update the membres déportés on this file' }),
  rapporteurWarnings: z.array(z.object({ id: z.string(), reason: z.enum(RAPPORTEUR_WARNING_REASONS) })).meta({
    description: 'the rapporteurs in place who keep the file despite a warning, for the secretariat only',
  }),
  rapporteurs: z.array(
    z.object({
      id: z.string(),
      firstName: z.string(),
      lastName: z.string(),
    }),
  ),
  membresDeportes: MembreDeporteSchema.array().meta({ description: 'in protocol order' }),
  observations: z.array(
    z.object({
      id: z.string(),
      audition: auditionScheduleSchema.nullable(),
      date: dateOnlyJsonSchema,
      followUp: z.enum(ObservationFollowUp.enum).nullable(),
      hasDescription: z.boolean(),
      hasUserComment: z.boolean(),
      magistrat: z.object({
        id: z.string(),
        name: z.string(),
      }),
    }),
  ),
  memo: MemoSchema.nullable().meta({
    description: 'null when the user keeps no personal notes on this file',
  }),
  summary: z
    .object({
      id: z.string(),
      canRead: z.boolean(),
      canWrite: z.boolean(),
      visibility: z
        .enum(PERSONAL_CONTENT_VISIBILITIES)
        .nullable()
        .meta({ description: 'null when the summary is not shared with the user' }),
    })
    .nullable(),
  hasAttachment: z.boolean(),
  juridictionSheetRequired: z.boolean().meta({
    description:
      'the secretariat is asked for a juridiction sheet: the targeted position requires one, none is attached and the alert is not hidden',
  }),
});

export type NominationFileAffectationItem = z.infer<typeof NominationFileAffectationItemSchema>;

export class PaginatedNominationFiles extends createPaginatedZodDto(NominationFileAffectationItemSchema) {}

export class DetailedNominationFileDto extends createZodDto(NominationFileAffectationItemSchema) {}
