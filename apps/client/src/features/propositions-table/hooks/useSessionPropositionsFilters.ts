import { useMemo } from 'react';
import { useIntl } from 'react-intl';

import { usePropositionsTable } from '../context/propositions-table.context';
import { PrioriteEnum, PrioriteEnumMessages } from '@/shared/enums/priorite.enum';
import type { TableMetaFilterAsyncList, TableMetaFilterEnum } from '@/shared/ui/data-table';
import { membreFullName } from '@/utils/user.utils';
import type { ListedCurrentlyAffectedRapporteursDto } from '@api/types';
import { getListCurrentlyAffectedRapporteursQueryOptions } from '@queries/nomination-sessions.queries';

export function useSessionPropositionsFilters(): {
  outcomes: TableMetaFilterEnum;
  priorities: TableMetaFilterEnum;
  rapporteurs: TableMetaFilterAsyncList;
} {
  const { formatMessage } = useIntl();
  const { outcomes, sessionId } = usePropositionsTable();

  return useMemo(
    () => ({
      outcomes: {
        filterId: 'outcomes',
        label: formatMessage({ defaultMessage: 'Issue(s)' }),
        type: 'enum',
        values: [{ id: 'null', label: formatMessage({ defaultMessage: 'Aucune' }) }].concat(
          outcomes.map(({ value, label }) => ({
            id: value,
            label: label.charAt(0).toUpperCase() + label.slice(1),
          })),
        ),
      },
      priorities: {
        emptyValue: { id: 'null', label: formatMessage({ defaultMessage: 'Aucune' }) },
        filterId: 'priorities',
        label: formatMessage({ defaultMessage: 'Priorité(s)' }),
        type: 'enum',
        values: Object.values(PrioriteEnum).map((priorite) => ({
          id: priorite,
          label: formatMessage(PrioriteEnumMessages[priorite]),
        })),
      },
      rapporteurs: {
        emptyValue: { id: 'null', label: formatMessage({ defaultMessage: 'Aucun' }) },
        filterId: 'rapporteurs',
        label: formatMessage({ defaultMessage: 'Rapporteur(s)' }),
        query: {
          ...getListCurrentlyAffectedRapporteursQueryOptions({ sessionId }),
          select: toListItems,
        },
        type: 'asyncList',
      },
    }),
    [formatMessage, outcomes, sessionId],
  );
}

function toListItems(data: ListedCurrentlyAffectedRapporteursDto) {
  return data.items.map(({ id, firstName, lastName }) => ({
    id,
    label: membreFullName({ firstName, lastName }),
  }));
}
