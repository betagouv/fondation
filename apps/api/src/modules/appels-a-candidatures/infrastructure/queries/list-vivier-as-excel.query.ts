import { Injectable, StreamableFile } from '@nestjs/common';

import { DateOnly } from '../../../../utils/date-only';
import { frenchDate } from '../../../../utils/french-date';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { Spreadsheet } from '../../../framework/files';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import { appelACandidaturesHeadingOf, type AppelACandidaturesType } from '../../domain/appel-a-candidatures';
import { candidatureStateOf, magistratStatusOf } from '../../domain/listed-candidature';
import type { CandidatureMagistratPosition } from '../candidature-magistrat';
import { MagistratCurrentPositionFinder } from '../finders/magistrat-current-position.finder';
import { VivierFinder, type VivierPost, type VivierQuery } from '../finders/vivier.finder';

type Row = {
  appel: string[];
  currentPosition: string | null;
  lolfiId: string;
  magistrat: string;
  magistratStatus: string;
  modifiedOn: DateOnly | null;
  submittedOn: DateOnly;
};

@Injectable()
export class ListVivierAsExcelQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly magistratCurrentPositionFinder: MagistratCurrentPositionFinder,
    private readonly vivierFinder: VivierFinder,
    private readonly spreadsheet: Spreadsheet,
  ) {}

  async handle(query: VivierQuery & { post: VivierPost }): Promise<StreamableFile> {
    const now = this.clock.now();
    const { currentPositions, matching, post } = await this.db.withTransaction(async () => {
      const { matching, post } = await this.vivierFinder.find({ ...query, now });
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
            { label: 'Appel à candidatures', type: 'longText', valueOf: ({ appel }) => appel, width: 36 },
          ],
          count: { one: 'candidature', other: 'candidatures' },
          emptyText: filters.length
            ? 'Aucune candidature ne correspond aux valeurs filtrées'
            : 'Aucune candidature en cours pour ce poste',
          filters,
          name: 'Candidatures en cours',
          rows: matching.map((candidature) => ({
            appel: appelLinesOf(candidature.appel),
            currentPosition: gradeAndPositionOf(
              candidature.magistrat.grade,
              currentPositions.get(candidature.magistrat.currentPositionId ?? '') ?? null,
            ),
            lolfiId: candidature.magistrat.externalId,
            magistrat: magistratFullName(candidature.magistrat),
            magistratStatus: magistratStatusOf(candidature.magistratStatus).label,
            modifiedOn: candidatureStateOf(candidature, candidature.magistratNominatedOn, today).modifiedOn,
            submittedOn: DateOnly.fromInstantInParis(candidature.submittedAt),
          })),
          title: { context: post.label, subject: 'Candidatures en cours' },
        }),
      ],
    });
  }
}

// the sort is left out: it does not change which candidatures are exported
function appliedFilters(query: VivierQuery): { label: string; value: string }[] {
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

/** the appel and its dates as the table writes them */
function appelLinesOf(appel: {
  deadline: Date | null;
  publishedOn: Date | null;
  type: AppelACandidaturesType;
}): string[] {
  const deadline = DateOnly.fromOptionalUtcDate(appel.deadline);
  const publishedOn = DateOnly.fromOptionalUtcDate(appel.publishedOn);
  const heading = appelACandidaturesHeadingOf(appel.type);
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
  position: CandidatureMagistratPosition | null,
): string | null {
  const label =
    position &&
    [position.function?.label, position.juridiction.label ?? position.juridiction.id]
      .filter(Boolean)
      .join(' ');
  return [grade, label].filter(Boolean).join(' - ') || null;
}
