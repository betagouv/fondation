import { FormattedMessage, useIntl } from 'react-intl';

import { whoWrote } from '@/utils/user.utils';
import type { FoundCallForApplicationsDto } from '@api/types';
import { useUser } from '@queries/auth.queries';

export function CallForApplicationsChange(props: {
  change: FoundCallForApplicationsDto['call']['lastUpdate'];
}) {
  const { formatDate } = useIntl();
  const { user } = useUser();
  const { change } = props;
  if (!change) return <FormattedMessage defaultMessage="Aucune" />;

  return (
    <FormattedMessage
      defaultMessage="{date}{who, select, self { par vous} someone { par {name}} other {}}"
      values={{
        date: formatDate(change.at, { format: 'zonedDateShort' }),
        name: change.by?.name,
        who: whoWrote({ currentUserId: user?.id, writer: change.by }),
      }}
    />
  );
}
