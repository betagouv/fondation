import assert from 'node:assert';

import { forwardRef, Inject, Injectable, StreamableFile } from '@nestjs/common';
import { build } from 'node-xlsx';

import { DateOnly } from '../../../../utils/date-only';
import { frenchDate } from '../../../../utils/french-date';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { contentDisposition, FILE_MIME_TYPES } from '../../../framework/files';
import type { SessionStatus } from '../../../session/transparence/infrastructure/finders/session-statuses.finder';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import { FormationEnum } from '../../../shared/formation.enum';
import type { ObservationBlockTrackingStatus } from '../../domain/observation-block';
import type { ObservationFollowUpEnum } from '../../domain/observation-follow-up';
import {
  type FollowedUpObservationsFilters,
  FollowedUpObservationsFinder,
} from '../finders/followed-up-observations.finder';

const COLUMNS = [
  { label: 'Session', width: 30 },
  { label: 'Date de la session', width: 12 },
  { label: 'Statut de la session', width: 12 },
  { label: 'Observant', width: 30 },
  { label: "Poste actuel de l'observant", width: 50 },
  { label: 'Date de réception', width: 12 },
  { label: 'Magistrat observé', width: 30 },
  { label: 'Poste actuel du magistrat observé', width: 50 },
  { label: 'Poste cible', width: 50 },
  { label: 'Suite', width: 16 },
  { label: 'Commentaire de suite', width: 50 },
  { label: 'Statut de suivi', width: 12 },
  { label: 'Commentaire de suivi', width: 50 },
  { label: 'Proposé depuis', width: 70 },
];

const FORMATIONS = [
  { file: 'siege', formation: FormationEnum.SIEGE, sheet: 'Siège' },
  { file: 'parquet', formation: FormationEnum.PARQUET, sheet: 'Parquet' },
] as const;

const FOLLOW_UP_LABELS = {
  ALERT: 'Signalement',
  INTERESTING: "Digne d'intérêt",
  REFERENCE: 'Recommandation',
} as const satisfies Record<ObservationFollowUpEnum, string>;

const SESSION_STATUS_LABELS = {
  ARCHIVED: 'Archivée',
  ONGOING: 'En cours',
  REPORTED: 'Restituée',
  TO_VALIDATE: 'Nouvelle',
} as const satisfies Record<SessionStatus, string>;

const TRACKING_STATUS_LABELS = {
  DONE: 'Terminé',
  IN_PROGRESS: 'En cours',
} as const satisfies Record<ObservationBlockTrackingStatus, string>;

// as the tables write it: the position alone without a grade, nothing without a position
function gradeAndPosition(targeted: { grade: string | null; position: string | null }): string {
  if (!targeted.position) return '';
  return targeted.grade ? `${targeted.grade} - ${targeted.position}` : targeted.position;
}

@Injectable()
export class ListFollowedUpObservationsAsExcelQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly followedUpObservations: FollowedUpObservationsFinder,

    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  async handle(query: {
    filters: FollowedUpObservationsFilters;
    sortBy: 'dateReception' | null;
    sortDesc: boolean;
  }): Promise<StreamableFile> {
    const { files, observations, propositions } = await this.db.withTransaction(async () => {
      const observations = await this.followedUpObservations.find(query);
      return {
        files: await this.sessions.internalFindNominationFilesByIds({
          nominationFileIds: observations.map(({ nominationFileId }) => nominationFileId),
        }),
        observations,
        propositions: await this.followedUpObservations.findLaterPropositions({
          observationIds: observations.map(({ id }) => id),
        }),
      };
    });

    const formations = FORMATIONS.filter(
      ({ formation }) => !query.filters.formation || formation === query.filters.formation,
    );
    const xlsx = build(
      formations.map(({ formation, sheet }) => ({
        // a formation without any observation keeps its header row
        data: [
          COLUMNS.map(({ label }) => label),
          ...observations
            .filter(({ session }) => session.formation === formation)
            .map((observation) => {
              const file = files.get(observation.nominationFileId);
              assert.ok(file, `no nomination file ${observation.nominationFileId}`);
              return [
                observation.session.name,
                frenchDate(observation.session.date),
                SESSION_STATUS_LABELS[observation.session.status],
                observation.observant.name,
                observation.observant.currentPosition ?? '',
                frenchDate(DateOnly.fromUtcDate(observation.dateReception)),
                file.name,
                gradeAndPosition({ grade: file.grade, position: file.currentPosition }),
                gradeAndPosition({ grade: file.targetedGrade, position: file.targetedPosition }),
                FOLLOW_UP_LABELS[observation.followUp],
                observation.followUpComment ?? '',
                TRACKING_STATUS_LABELS[observation.tracking.status],
                observation.tracking.comment ?? '',
                (propositions.get(observation.id) ?? [])
                  .map(
                    ({ number, session, targetedGrade, targetedPosition }) =>
                      `${session.name} (${frenchDate(session.date)})${number === null ? '' : `, n° ${number}`} : ${gradeAndPosition({ grade: targetedGrade, position: targetedPosition })}`,
                  )
                  .join('\n'),
              ];
            }),
        ],
        name: sheet,
        options: { '!cols': COLUMNS.map(({ width }) => ({ wch: width })) },
      })),
    );

    const { filters } = query;
    const filtered =
      filters.search !== null ||
      [filters.followUps, filters.sessionStatuses, filters.sessionYears, filters.trackingStatuses].some(
        (values) => values.length > 0,
      );
    const { day, month, year } = DateOnly.fromInstantInParis(this.clock.now()).toJson();
    const name = [
      'suivi-des-observations',
      // both formations go unnamed
      ...(filters.formation ? formations.map(({ file }) => file) : []),
      ...(filtered ? ['filtre'] : []),
      [year, month, day].map((part) => String(part).padStart(2, '0')).join('-'),
    ].join('-');

    return new StreamableFile(Buffer.from(xlsx), {
      disposition: contentDisposition({ download: true, name: `${name}.xlsx` }),
      type: FILE_MIME_TYPES.xlsx,
    });
  }
}
