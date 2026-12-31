import { Injectable, StreamableFile } from '@nestjs/common';

import { DateOnly } from '../../../../utils/date-only';
import { frenchDate } from '../../../../utils/french-date';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { Spreadsheet } from '../../../framework/files';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import { appelACandidaturesHeadingOf, type AppelACandidaturesType } from '../../domain/appel-a-candidatures';
import { candidatureStateOf, magistratStatusOf } from '../../domain/listed-candidature';
import type { CandidatureMagistratPoste } from '../candidature-magistrat';
import { MagistratCurrentPosteFinder } from '../finders/magistrat-current-poste.finder';
import { VivierFinder, type VivierPoste, type VivierQuery } from '../finders/vivier.finder';

type Row = {
  appel: string[];
  currentPoste: string | null;
  lolfiId: string;
  magistrat: string;
  magistratComment: string | null;
  magistratStatus: string;
  modifiedOn: DateOnly | null;
  sgComment: string | null;
  submittedOn: DateOnly;
};

@Injectable()
export class ListVivierAsExcelQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly magistratCurrentPosteFinder: MagistratCurrentPosteFinder,
    private readonly vivierFinder: VivierFinder,
    private readonly spreadsheet: Spreadsheet,
  ) {}

  async handle(query: VivierQuery & { poste: VivierPoste }): Promise<StreamableFile> {
    const now = this.clock.now();
    const { currentPostes, matching, poste } = await this.db.withTransaction(async () => {
      const { matching, poste } = await this.vivierFinder.find({ ...query, now });
      return {
        currentPostes: await this.magistratCurrentPosteFinder.among(
          matching.map(({ magistrat }) => magistrat.currentPosteId),
        ),
        matching,
        poste,
      };
    });

    const today = DateOnly.fromInstantInParis(now);
    const filters = appliedFilters(query);

    return this.spreadsheet.toFile({
      fileName: ['candidatures en cours', poste.shortLabel, ...(filters.length ? ['filtre'] : [])],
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
              valueOf: ({ currentPoste }) => currentPoste,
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
            {
              label: 'Commentaire du secrétariat général',
              type: 'longText',
              valueOf: ({ sgComment }) => sgComment,
              width: 60,
            },
            {
              label: 'Commentaire du magistrat',
              type: 'longText',
              valueOf: ({ magistratComment }) => magistratComment,
              width: 60,
            },
          ],
          count: { one: 'candidature', other: 'candidatures' },
          emptyText: filters.length
            ? 'Aucune candidature ne correspond aux valeurs filtrées'
            : 'Aucune candidature en cours pour ce poste',
          filters,
          name: 'Candidatures en cours',
          rows: matching.map((candidature) => ({
            appel: appelLinesOf(candidature.appel),
            currentPoste: gradeAndPosteOf(
              candidature.magistrat.grade,
              currentPostes.get(candidature.magistrat.currentPosteId ?? '') ?? null,
            ),
            lolfiId: candidature.magistrat.externalId,
            magistrat: magistratFullName(candidature.magistrat),
            magistratComment: candidature.comment,
            magistratStatus: magistratStatusOf(candidature.magistratStatus).label,
            modifiedOn: candidatureStateOf(candidature, candidature.magistratNominatedOn, today).modifiedOn,
            sgComment: candidature.sgComment?.comment ?? null,
            submittedOn: DateOnly.fromInstantInParis(candidature.submittedAt),
          })),
          title: { context: poste.label, subject: 'Candidatures en cours' },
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

// TODO: see MagistratGradeAndPoste.tsx
function gradeAndPosteOf(grade: string | null, poste: CandidatureMagistratPoste | null): string | null {
  const label =
    poste &&
    [poste.fonction?.label, poste.juridiction.label ?? poste.juridiction.id].filter(Boolean).join(' ');
  return [grade, label].filter(Boolean).join(' - ') || null;
}
