import { useIntl } from 'react-intl';
import { generatePath } from 'react-router';

import { useBreadcrumbRoot } from '@/shared/hooks/useBreadcrumbRoot';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { useCallForApplicationsQuery } from '@queries/calls-for-applications.queries';

export function CallForApplicationsDocumentBreadcrumb(props: { callId: string; currentPageLabel: string }) {
  const { formatMessage } = useIntl();
  const breadcrumbRoot = useBreadcrumbRoot();
  const found = useCallForApplicationsQuery(props.callId);

  return (
    <Breadcrumb
      ariaLabel={formatMessage({ defaultMessage: "Fil d'Ariane du document de l'appel à candidatures" })}
      breadcrumb={{
        currentPageLabel: props.currentPageLabel,
        segments: [
          ...breadcrumbRoot,
          {
            label: formatMessage({ defaultMessage: 'Appels à candidatures' }),
            to: ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS,
          },
          ...(found.data
            ? [
                {
                  label: found.data.title,
                  to: generatePath(ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_DETAILS, {
                    callId: props.callId,
                  }),
                },
              ]
            : []),
        ],
      }}
      id="call-for-applications-document-breadcrumb"
    />
  );
}
