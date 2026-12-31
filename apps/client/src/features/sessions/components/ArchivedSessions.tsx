import { FormattedMessage, useIntl } from 'react-intl';

import { useBreadcrumbRoot } from '@/shared/hooks/useBreadcrumbRoot';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import type { SessionSpace } from '@/utils/route-path.utils';
import { useMembreBreadcrumbRoot } from '@/utils/transparences-breadcrumb.utils';

import { ArchivedSessionsTable } from './ArchivedSessionsTable';

export function ArchivedSessions(props: { space: SessionSpace; withFormationFilter: boolean }) {
  const { formatMessage } = useIntl();
  const breadcrumbRoot = useBreadcrumbRoot();
  const membreRoot = useMembreBreadcrumbRoot();

  return (
    <>
      <Breadcrumb
        ariaLabel={formatMessage({ defaultMessage: "Fil d'Ariane des sessions archivées" })}
        breadcrumb={{
          currentPageLabel: formatMessage({ defaultMessage: 'Sessions archivées' }),
          segments: props.space === 'SG' ? breadcrumbRoot : membreRoot,
        }}
        id="archived-sessions-breadcrumb"
      />
      <ArchivedSessionsTable
        space={props.space}
        title={<FormattedMessage defaultMessage="Sessions archivées" />}
        withFormationFilter={props.withFormationFilter}
      />
    </>
  );
}
