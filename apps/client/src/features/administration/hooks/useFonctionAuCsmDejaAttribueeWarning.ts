import { useIntl } from 'react-intl';

import { type AdminUserRoleEnum, useFonctionsAuCsmAttribueesQuery } from '@/queries/administration.queries';

export function useFonctionAuCsmDejaAttribueeWarning(
  role: AdminUserRoleEnum | undefined,
  options: { enabled: boolean; userId?: string },
): string | undefined {
  const { formatMessage } = useIntl();
  const { data: fonctionsAuCsmAttribuees } = useFonctionsAuCsmAttribueesQuery({ enabled: options.enabled });

  const fonctionAuCsmAttribuee = fonctionsAuCsmAttribuees?.find((item) => item.role.id === role);
  if (!fonctionAuCsmAttribuee || fonctionAuCsmAttribuee.user.id === options.userId) return undefined;

  return formatMessage(
    { defaultMessage: '{name} perdra la fonction de {fonctionAuCsm} et deviendra {nextRole}.' },
    {
      fonctionAuCsm: fonctionAuCsmAttribuee.role.label,
      name: fonctionAuCsmAttribuee.user.name,
      nextRole: fonctionAuCsmAttribuee.user.nextRole.label,
    },
  );
}
