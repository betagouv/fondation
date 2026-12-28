import { Injectable, StreamableFile } from '@nestjs/common';

import { DateOnly } from '../../../../utils/date-only';
import { frenchDate } from '../../../../utils/french-date';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { Spreadsheet } from '../../../framework/files';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import {
  callForApplicationsHeadingOf,
  type CallForApplicationsType,
} from '../../domain/call-for-applications';
import { applicationStateOf, magistratStatusOf } from '../../domain/listed-application';
import type { ApplicationMagistratPosition } from '../application-magistrat';
import { MagistratCurrentPositionFinder } from '../finders/magistrat-current-position.finder';
import { PoolApplicationsFinder, type PoolPost, type PoolQuery } from '../finders/pool-applications.finder';

type Row = {
  call: string[];
  currentPosition: string | null;
  lolfiId: string;
  magistrat: string;
  magistratStatus: string;
  modifiedOn: DateOnly | null;
  submittedOn: DateOnly;
};

@Injectable()
export class ListPoolApplicationsAsExcelQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly magistratCurrentPositionFinder: MagistratCurrentPositionFinder,
    private readonly poolApplications: PoolApplicationsFinder,
    private readonly spreadsheet: Spreadsheet,
  ) {}

  async handle(query: PoolQuery & { post: PoolPost }): Promise<StreamableFile> {
    const now = this.clock.now();
    const { currentPositions, matching, post } = await this.db.withTransaction(async () => {
      const { matching, post } = await this.poolApplications.find({ ...query, now });
      return {
        currentPositions: await this.magistratCurrentPositionFinder.among(
          matching.map(({ magistrat }) => magistrat.currentPositionId),
        ),
        matching,
        post,
      };
    });

    const today = DateOnly.fromInstantInParis(now);
    const filters = appliedFilters(query);

    return this.spreadsheet.toFile({
      fileName: ['candidatures en cours', post.shortLabel, ...(filters.length ? ['filtre'] : [])],
      sheets: [
        Spreadsheet.sheet<Row>({
          columns: [
            {
              label: 'Identifiant',
              required: true,
              type: 'text',
              valueOf: ({ lolfiId }) => lolfiId,
              width: 14,
            },
            { label: 'Magistrat', type: 'longText', valueOf: ({ magistrat }) => magistrat, width: 40 },
            {
              label: 'Statut du magistrat',
              type: 'text',
              valueOf: ({ magistratStatus }) => magistratStatus,
              width: 20,
            },
            {
              label: 'Poste actuel',
              type: 'longText',
              valueOf: ({ currentPosition }) => currentPosition,
              width: 60,
            },
            {
              label: 'Date de candidature',
              type: 'date',
              valueOf: ({ submittedOn }) => submittedOn,
              width: 14,
            },
            { label: 'Modifiée le', type: 'date', valueOf: ({ modifiedOn }) => modifiedOn, width: 14 },
            { label: 'Appel à candidatures', type: 'longText', valueOf: ({ call }) => call, width: 36 },
          ],
          count: { one: 'candidature', other: 'candidatures' },
          emptyText: filters.length
            ? 'Aucune candidature ne correspond aux valeurs filtrées'
            : 'Aucune candidature en cours pour ce poste',
          filters,
          name: 'Candidatures en cours',
          rows: matching.map((application) => ({
            call: callLinesOf(application.call),
            currentPosition: gradeAndPositionOf(
              application.magistrat.grade,
              currentPositions.get(application.magistrat.currentPositionId ?? '') ?? null,
            ),
            lolfiId: application.magistrat.externalId,
            magistrat: magistratFullName(application.magistrat),
            magistratStatus: magistratStatusOf(application.magistratStatus).label,
            modifiedOn: applicationStateOf(application, application.magistratNominatedOn, today).modifiedOn,
            submittedOn: DateOnly.fromInstantInParis(application.submittedAt),
          })),
          title: { context: post.label, subject: 'Candidatures en cours' },
        }),
      ],
    });
  }
}

// the sort is left out: it does not change which applications are exported
function appliedFilters(query: PoolQuery): { label: string; value: string }[] {
  const search = query.search?.trim();
  return [
    ...(search ? [{ label: 'Recherche', value: search }] : []),
    ...(query.magistratStatuses.length
      ? [
          {
            label: 'Statut du magistrat',
            value: query.magistratStatuses.map((status) => magistratStatusOf(status).label).join(', '),
          },
        ]
      : []),
  ];
}

/** the call and its dates as the table writes them */
function callLinesOf(call: {
  deadline: Date | null;
  publishedOn: Date | null;
  type: CallForApplicationsType;
}): string[] {
  const deadline = DateOnly.fromOptionalUtcDate(call.deadline);
  const publishedOn = DateOnly.fromOptionalUtcDate(call.publishedOn);
  const heading = callForApplicationsHeadingOf(call.type);
  if (!publishedOn) return [heading];
  return [
    heading,
    deadline
      ? `Du ${frenchDate(publishedOn)} au ${frenchDate(deadline)}`
      : `Publié le ${frenchDate(publishedOn)}`,
  ];
}

// TODO: see MagistratGradeAndPosition.tsx
function gradeAndPositionOf(
  grade: string | null,
  position: ApplicationMagistratPosition | null,
): string | null {
  const label =
    position &&
    [position.function?.label, position.jurisdiction.label ?? position.jurisdiction.id]
      .filter(Boolean)
      .join(' ');
  return [grade, label].filter(Boolean).join(' - ') || null;
}
