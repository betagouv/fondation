import z from 'zod';

import { listOf } from '../../../../utils/query-list';
import { createSortableDto } from '../../../framework/sorting';
import { COUR_DE_CASSATION_POSITIONS } from '../../../shared/cour-de-cassation-position.enum';
import { ALERT_DEADLINES, POSITION_ALERTS } from '../../domain/position-alert';
import { POSITION_STATUSES } from '../../domain/position-status';

const statusAndAlertFilters = {
  alerts: listOf(z.enum(POSITION_ALERTS)),
  deadlines: listOf(z.enum(ALERT_DEADLINES)),
  search: z.string().optional(),
  statuses: listOf(z.enum(POSITION_STATUSES)),
};

export class ListCourDAppelFirstPresidentsDto extends createSortableDto(
  z.object({
    ...statusAndAlertFilters,
    sortBy: z.enum(['installationDate', 'juridiction', 'name', 'status']).optional(),
  }),
) {}

export class ListTribunalJudiciairePresidentsDto extends createSortableDto(
  z.object({
    ...statusAndAlertFilters,
    ressorts: listOf(z.string()),
    sortBy: z.enum(['installationDate', 'juridiction', 'name', 'ressort', 'status']).optional(),
  }),
) {}

export class ListCourDeCassationHoldersDto extends createSortableDto(
  z.object({
    ...statusAndAlertFilters,
    positions: listOf(z.enum(COUR_DE_CASSATION_POSITIONS)),
    sortBy: z.enum(['installationDate', 'name', 'status']).optional(),
  }),
) {}
