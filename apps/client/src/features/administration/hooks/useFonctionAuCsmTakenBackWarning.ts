import { useIntl } from 'react-intl';

import { type AdminUserRoleEnum, useFonctionAuCsmHoldersQuery } from '@/queries/administration.queries';

export function useFonctionAuCsmTakenBackWarning(
  role: AdminUserRoleEnum | undefined,
  options: { enabled: boolean; userId?: string },
): string | undefined {
  const { formatMessage } = useIntl();
  const { data: fonctionAuCsmHolders } = useFonctionAuCsmHoldersQuery({ enabled: options.enabled });

  const fonctionAuCsmHolder = fonctionAuCsmHolders?.find((item) => item.role.id === role);
  if (!fonctionAuCsmHolder || fonctionAuCsmHolder.holder.id === options.userId) return undefined;

  return formatMessage(
    { defaultMessage: '{name} perdra la fonction de {fonctionAuCsm} et deviendra {nextRole}.' },
    {
      fonctionAuCsm: fonctionAuCsmHolder.role.label,
      name: fonctionAuCsmHolder.holder.name,
      nextRole: fonctionAuCsmHolder.holder.nextRole.label,
    },
  );
}
