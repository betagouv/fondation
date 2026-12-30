import z from 'zod';

import { listOf } from '../../../../utils/query-list';
import { createSortableDto } from '../../../framework/sorting';
import { COUR_DE_CASSATION_FONCTIONS } from '../../../shared/cour-de-cassation-fonction.enum';
import { ALERT_DEADLINES, POSTE_ALERTS } from '../../domain/poste-alert';
import { POSTE_STATUSES } from '../../domain/poste-status';

const statusAndAlertFilters = {
  alerts: listOf(z.enum(POSTE_ALERTS)),
  deadlines: listOf(z.enum(ALERT_DEADLINES)),
  search: z.string().optional(),
  statuses: listOf(z.enum(POSTE_STATUSES)),
};

export class ListPremiersPresidentsCourDAppelDto extends createSortableDto(
  z.object({
    ...statusAndAlertFilters,
    sortBy: z.enum(['installationDate', 'juridiction', 'name', 'status']).optional(),
  }),
) {}

export class ListPresidentsTribunalJudiciaireDto extends createSortableDto(
  z.object({
    ...statusAndAlertFilters,
    ressorts: listOf(z.string()),
    sortBy: z.enum(['installationDate', 'juridiction', 'name', 'ressort', 'status']).optional(),
  }),
) {}

export class ListMagistratsCourDeCassationDto extends createSortableDto(
  z.object({
    ...statusAndAlertFilters,
    fonctions: listOf(z.enum(COUR_DE_CASSATION_FONCTIONS)),
    sortBy: z.enum(['installationDate', 'name', 'status']).optional(),
  }),
) {}
