import assert from 'node:assert';

import { forwardRef, Inject, Injectable, StreamableFile } from '@nestjs/common';

import { DateOnly } from '../../../../utils/date-only';
import { frenchDate } from '../../../../utils/french-date';
import { Db } from '../../../framework/database';
import { type Sheet, Spreadsheet } from '../../../framework/files';
import type { SessionStatus } from '../../../session/transparence/infrastructure/finders/session-statuses.finder';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import { FormationEnum } from '../../../shared/formation.enum';
import { formationLabel } from '../../../shared/mappers/formation.mapper';
import type { ObservationBlockTrackingStatus } from '../../domain/observation-block';
import type { ObservationFollowUpEnum } from '../../domain/observation-follow-up';
import {
  type FollowedUpObservation,
  type FollowedUpObservationsFilters,
  FollowedUpObservationsFinder,
} from '../finders/followed-up-observations.finder';

const FOLLOW_UP_LABELS = {
  ALERT: 'Signalement',
  INTERESTING: "Digne d'intérêt",
  REFERENCE: 'Recommandation',
} as const satisfies Record<ObservationFollowUpEnum, string>;

// TODO: see FollowedUpObservationsTable.tsx
const SESSION_STATUS_LABELS = {
  ARCHIVED: 'Sessions archivées',
  ONGOING: 'Sessions en cours',
  RESTITUE: 'Sessions restituées',
  TO_VALIDATE: 'Nouvelles sessions',
} as const satisfies Record<SessionStatus, string>;

const TRACKING_STATUS_LABELS = {
  DONE: 'Terminé',
  IN_PROGRESS: 'En cours',
} as const satisfies Record<ObservationBlockTrackingStatus, string>;

type Row = {
  laterPropositions: string[];
  observation: FollowedUpObservation;
  proposition: { name: string; targetedGrade: string | null; targetedPoste: string | null };
};

// as the tables write it: the poste alone without a grade, nothing without a poste
function gradeAndPoste(targeted: { grade: string | null; poste: string | null }): string {
  if (!targeted.poste) return '';
  return targeted.grade ? `${targeted.grade} - ${targeted.poste}` : targeted.poste;
}

// the sort is left out: it does not change which observations are exported
function appliedFilters(filters: FollowedUpObservationsFilters): { label: string; value: string }[] {
  return [
    { label: 'Recherche', values: filters.search === null ? [] : [filters.search] },
    {
      label: 'Suites',
      values: filters.followUps.map((followUp) => (followUp ? FOLLOW_UP_LABELS[followUp] : 'Aucune')),
    },
    {
      label: 'Statuts de session',
      values: filters.sessionStatuses.map((status) => SESSION_STATUS_LABELS[status]),
    },
    { label: 'Années', values: filters.sessionYears.map(String) },
    {
      label: 'Statuts de suivi',
      values: filters.trackingStatuses.map((status) => TRACKING_STATUS_LABELS[status]),
    },
  ].flatMap(({ label, values }) => (values.length ? [{ label, value: values.join(', ') }] : []));
}

@Injectable()
export class ListFollowedUpObservationsAsExcelQuery {
  constructor(
    private readonly db: Db,
    private readonly followedUpObservations: FollowedUpObservationsFinder,
    private readonly spreadsheet: Spreadsheet,

    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  async handle(query: {
    filters: FollowedUpObservationsFilters;
    sortBy: 'dateReception' | null;
    sortDesc: boolean;
  }): Promise<StreamableFile> {
    const { laterPropositions, observations, propositions } = await this.db.withTransaction(async () => {
      const observations = await this.followedUpObservations.find(query);
      return {
        laterPropositions: await this.followedUpObservations.findLaterPropositions({
          observationIds: observations.map(({ id }) => id),
        }),
        observations,
        propositions: await this.sessions.internalFindPropositionsByIds({
          propositionIds: observations.map(({ propositionId }) => propositionId),
        }),
      };
    });

    const rows = observations.map((observation): Row => {
      const proposition = propositions.get(observation.propositionId);
      assert.ok(proposition, `no proposition ${observation.propositionId}`);
      return {
        laterPropositions: (laterPropositions.get(observation.id) ?? []).map(
          ({ number, session, targetedGrade, targetedPoste }) =>
            `${session.name} (${frenchDate(session.date)})${number === null ? '' : `, n° ${number}`} : ${gradeAndPoste({ grade: targetedGrade, poste: targetedPoste })}`,
        ),
        observation,
        proposition,
      };
    });
    const { filters } = query;
    const applied = appliedFilters(filters);
    const sheetOf = (formation: FormationEnum): Sheet =>
      Spreadsheet.sheet<Row>({
        columns: [
          {
            label: 'Session',
            type: 'longText',
            valueOf: ({ observation }) => observation.session.name,
            width: 16,
          },
          {
            label: 'Date de la session',
            type: 'date',
            valueOf: ({ observation }) => observation.session.date,
            width: 11,
          },
          {
            label: 'Observant',
            required: true,
            type: 'longText',
            valueOf: ({ observation }) => observation.observant.name,
            width: 18,
          },
          {
            label: 'Suite',
            type: 'text',
            valueOf: ({ observation }) => FOLLOW_UP_LABELS[observation.followUp],
            width: 14,
          },
          {
            label: 'Commentaire de suite',
            type: 'longText',
            valueOf: ({ observation }) => observation.followUpComment,
            width: 18,
          },
          {
            label: "Poste actuel de l'observant",
            type: 'longText',
            valueOf: ({ observation }) => observation.observant.currentPoste,
            width: 18,
          },
          {
            label: 'Date de réception',
            type: 'date',
            valueOf: ({ observation }) => DateOnly.fromUtcDate(observation.dateReception),
            width: 11,
          },
          {
            label: 'Magistrat observé',
            type: 'longText',
            valueOf: ({ proposition }) => proposition.name,
            width: 18,
          },
          {
            label: 'Poste cible',
            type: 'longText',
            valueOf: ({ proposition }) =>
              gradeAndPoste({ grade: proposition.targetedGrade, poste: proposition.targetedPoste }),
            width: 18,
          },
          {
            label: 'Statut de suivi',
            type: 'text',
            valueOf: ({ observation }) => TRACKING_STATUS_LABELS[observation.tracking.status],
            width: 10,
          },
          {
            label: 'Commentaire de suivi',
            type: 'longText',
            valueOf: ({ observation }) => observation.tracking.comment,
            width: 18,
          },
          {
            label: 'Proposé depuis',
            type: 'longText',
            valueOf: ({ laterPropositions }) => laterPropositions,
            width: 30,
          },
        ],
        count: { one: 'observation', other: 'observations' },
        emptyText: applied.length
          ? 'Aucune observation ne correspond aux valeurs filtrées'
          : 'Aucune observation n’a de suite',
        filters: applied,
        name: formationLabel(formation),
        rows: rows.filter(({ observation }) => observation.session.formation === formation),
        title: { context: formationLabel(formation), subject: 'Suivi des observations' },
      });

    return this.spreadsheet.toFile({
      fileName: [
        'suivi-des-observations',
        ...(filters.formation ? [formationLabel(filters.formation)] : []),
        ...(applied.length ? ['filtre'] : []),
      ],
      // both formations go unnamed, a sheet each
      sheets: filters.formation
        ? [sheetOf(filters.formation)]
        : [sheetOf(FormationEnum.SIEGE), sheetOf(FormationEnum.PARQUET)],
    });
  }
}
