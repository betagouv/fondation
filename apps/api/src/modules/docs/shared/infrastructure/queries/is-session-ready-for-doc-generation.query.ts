import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { DateOnly, DateOnlyJson, dateOnlyJsonSchema } from '../../../../../utils/date-only';
import { isDefined } from '../../../../../utils/is-defined';
import { initials } from '../../../../../utils/user.util';
import { Db } from '../../../../framework/database';
import { TransparenceService } from '../../../../session/transparence/infrastructure/transparence.service';
import type { PublicationStatus } from '../../../../shared/publication-status.enum';
import { ordreDuJourProgressOf } from '../../domain/ordre-du-jour-progress';
import { ActedPropositionsFinder } from '../finders/acted-propositions.finder';
import { OrdreDuJourFinder } from '../finders/ordre-du-jour.finder';
import { ORDRE_DU_JOUR_CONTENT_VERSIONS, ordreDuJourContentOf } from '../ordre-du-jour-content';

const ORDRE_DU_JOUR_BLOCKERS = ['ARCHIVED', 'NO_AFFECTATION', 'ALL_PROPOSITIONS_IN_NOTICE'] as const;

const ORDRE_DU_JOUR_WARNINGS = ['NEVER_PUBLISHED', 'UNPUBLISHED_CHANGES'] as const;

const PROCES_VERBAL_BLOCKERS = [
  'NO_ORDRE_DU_JOUR',
  'ALL_ORDRES_DU_JOUR_HAVE_PROCES_VERBAL',
  'NEVER_PUBLISHED',
  'INCOMPLETE_ORDRE_DU_JOUR',
] as const;

type ProcesVerbalBlocker = {
  ordresDuJour: {
    ordreDuJourId: string;
    presidentDeSeanceInitials: string;
    propositionsCount: number;
    propositionsWithoutOutcome: number;
    propositionsWithoutRapporteur: number;
    propositionsWithUnpublishedRapporteur: number;
    meetingDate: DateOnlyJson;
  }[];
  reason: (typeof PROCES_VERBAL_BLOCKERS)[number];
};

@Injectable()
export class IsSessionReadyForDocGenerationQuery {
  constructor(
    private readonly db: Db,
    private readonly ordresDuJour: OrdreDuJourFinder,
    private readonly actedPropositions: ActedPropositionsFinder,

    @Inject(forwardRef(() => TransparenceService))
    private readonly transparences: TransparenceService,
  ) {}

  @Transactional()
  async handle(query: { sessionId: string }): Promise<DocGenerationSessionReadinessDto> {
    const session = await this.transparences.internalGetSession({ sessionId: query.sessionId });
    if (session.isArchived) {
      return {
        ordreDuJourBlocker: 'ARCHIVED',
        canCreateOrdreDuJour: false,
        canCreateProcesVerbal: false,
        ordreDuJourWarning: null,
        isReady: false,
        procesVerbalBlocker: null,
      };
    }

    const lastVersion = await this.transparences.internalFindLastAffectationVersion({
      sessionId: query.sessionId,
    });
    const publishedVersion = await this.transparences.internalFindLastPublishedAffectationVersion({
      sessionId: query.sessionId,
    });

    // acted: a final outcome carried by a notice restituée, whatever the procès-verbal says
    const sessionPropositionIds = new Set(
      (
        await this.transparences.internalFindSessionNominationFileOutcomes({ sessionId: query.sessionId })
      ).keys(),
    );
    const actedPropositionIds =
      sessionPropositionIds.size > 0
        ? await this.actedPropositions.find({ propositionIds: sessionPropositionIds })
        : new Set();
    const hasAnyUnactedProposition = [...sessionPropositionIds].some((id) => !actedPropositionIds.has(id));

    // every version keeps its own rows: a rapporteur removed since then still sits in the older ones
    const hasAnyRapporteur =
      !lastVersion.isNone() &&
      (await this.transparences.internalCountAffectedRapporteurs({
        sessionId: query.sessionId,
        versionId: lastVersion.id,
      })) > 0;

    const ordreDuJourBlocker = ordreDuJourBlockerOf({
      hasAnyRapporteur,
      hasAnyUnactedProposition,
    });

    const canCreateProcesVerbal =
      !publishedVersion.isNone() &&
      (await this.ordresDuJour.hasAnyReadyForProcesVerbal({
        affectationVersionId: publishedVersion.id,
        sessionId: query.sessionId,
      }));

    return {
      ordreDuJourBlocker,
      canCreateOrdreDuJour: ordreDuJourBlocker === null,
      canCreateProcesVerbal,
      ordreDuJourWarning: ordreDuJourWarningOf(
        await this.transparences.internalFindAffectationsPublicationStatus({
          draftVersionId: lastVersion.map((version) => (version.status === 'BROUILLON' ? version.id : null)),
          publishedVersionId: publishedVersion.optionalId ?? null,
        }),
      ),
      isReady: ordreDuJourBlocker === null || canCreateProcesVerbal,
      procesVerbalBlocker: canCreateProcesVerbal
        ? null
        : publishedVersion.isNone()
          ? blocker('NEVER_PUBLISHED')
          : await this.procesVerbalBlocker({
              affectationVersionId: publishedVersion.id,
              sessionId: query.sessionId,
            }),
    };
  }

  // TODO: see OrdreDuJourFinder.findProcesVerbalReadiness
  private async procesVerbalBlocker(query: {
    affectationVersionId: string;
    sessionId: string;
  }): Promise<ProcesVerbalBlocker> {
    const found = await this.db.tx.ordreDuJour.findMany({
      where: { sessionId: query.sessionId },
      select: {
        id: true,
        procesVerbalId: true,
        versions: {
          ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
          select: {
            presidentDeSeanceFirstName: true,
            presidentDeSeanceLastName: true,
            propositions: { select: { propositionId: true } },
            sessionMeetingDate: true,
            status: true,
          },
        },
      } satisfies Prisma.OrdreDuJourSelect,
    });

    const ordresDuJour = found
      .flatMap(({ versions, ...ordreDuJour }) => {
        const published = ordreDuJourContentOf(versions);
        return published ? [{ ...ordreDuJour, published }] : [];
      })
      .sort((a, b) => a.published.sessionMeetingDate.getTime() - b.published.sessionMeetingDate.getTime());

    if (ordresDuJour.length === 0) return blocker('NO_ORDRE_DU_JOUR');

    const ordresDuJourWithoutProcesVerbal = ordresDuJour.filter(
      ({ procesVerbalId }) => !isDefined(procesVerbalId),
    );
    if (ordresDuJourWithoutProcesVerbal.length === 0) return blocker('ALL_ORDRES_DU_JOUR_HAVE_PROCES_VERBAL');

    const progress = await this.transparences.internalFindNominationFilesProgress({
      affectationVersionId: query.affectationVersionId,
      nominationFileIds: [
        ...new Set(
          ordresDuJourWithoutProcesVerbal.flatMap(({ published }) =>
            published.propositions.map(({ propositionId }) => propositionId).filter(isDefined),
          ),
        ),
      ],
    });

    const incompleteOrdresDuJour = ordresDuJourWithoutProcesVerbal.flatMap((ordreDuJour) => {
      const {
        propositionsCount,
        propositionsWithoutOutcome,
        propositionsWithoutRapporteur,
        propositionsWithUnpublishedRapporteur,
      } = ordreDuJourProgressOf(
        ordreDuJour.published.propositions.map(({ propositionId }) =>
          propositionId ? (progress.get(propositionId) ?? null) : null,
        ),
      );

      const incomplete = {
        ordreDuJourId: ordreDuJour.id,
        presidentDeSeanceInitials: initials({
          firstName: ordreDuJour.published.presidentDeSeanceFirstName,
          lastName: ordreDuJour.published.presidentDeSeanceLastName,
        }),
        propositionsCount,
        propositionsWithoutOutcome,
        propositionsWithoutRapporteur,
        propositionsWithUnpublishedRapporteur,
        meetingDate: DateOnly.fromUtcDate(ordreDuJour.published.sessionMeetingDate).toJson(),
      };

      return missingCount(incomplete) > 0 ? [incomplete] : [];
    });

    return { ordresDuJour: incompleteOrdresDuJour, reason: 'INCOMPLETE_ORDRE_DU_JOUR' };
  }
}

function missingCount(ordreDuJour: ProcesVerbalBlocker['ordresDuJour'][number]): number {
  return (
    ordreDuJour.propositionsWithoutOutcome +
    ordreDuJour.propositionsWithoutRapporteur +
    ordreDuJour.propositionsWithUnpublishedRapporteur
  );
}

function blocker(reason: ProcesVerbalBlocker['reason']): ProcesVerbalBlocker {
  return { ordresDuJour: [], reason };
}

function ordreDuJourBlockerOf(session: {
  hasAnyRapporteur: boolean;
  hasAnyUnactedProposition: boolean;
}): (typeof ORDRE_DU_JOUR_BLOCKERS)[number] | null {
  if (!session.hasAnyRapporteur) return 'NO_AFFECTATION';
  if (!session.hasAnyUnactedProposition) return 'ALL_PROPOSITIONS_IN_NOTICE';

  return null;
}

function ordreDuJourWarningOf(status: PublicationStatus): (typeof ORDRE_DU_JOUR_WARNINGS)[number] | null {
  return status === 'NEVER_PUBLISHED' || status === 'UNPUBLISHED_CHANGES' ? status : null;
}

export class DocGenerationSessionReadinessDto extends createZodDto(
  z.object({
    isReady: z.boolean(),
    canCreateOrdreDuJour: z.boolean(),
    canCreateProcesVerbal: z.boolean(),
    ordreDuJourBlocker: z.enum(ORDRE_DU_JOUR_BLOCKERS).nullable(),
    /** the ordre du jour does not wait for a publication, yet it prints the published rapporteurs only */
    ordreDuJourWarning: z.enum(ORDRE_DU_JOUR_WARNINGS).nullable(),
    procesVerbalBlocker: z
      .object({
        reason: z.enum(PROCES_VERBAL_BLOCKERS),
        ordresDuJour: z.array(
          z.object({
            ordreDuJourId: z.string(),
            presidentDeSeanceInitials: z.string(),
            propositionsCount: z.number().int(),
            meetingDate: dateOnlyJsonSchema,
            propositionsWithoutOutcome: z.number().int(),
            propositionsWithoutRapporteur: z.number().int(),
            propositionsWithUnpublishedRapporteur: z.number().int(),
          }),
        ),
      })
      .nullable(),
  }),
) {}
