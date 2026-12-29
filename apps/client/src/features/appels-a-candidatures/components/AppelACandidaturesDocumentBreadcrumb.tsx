import { useIntl } from 'react-intl';
import { generatePath } from 'react-router';

import { useBreadcrumbRoot } from '@/shared/hooks/useBreadcrumbRoot';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { useAppelACandidaturesQuery } from '@queries/appels-a-candidatures.queries';

export function AppelACandidaturesDocumentBreadcrumb(props: { appelId: string; currentPageLabel: string }) {
  const { formatMessage } = useIntl();
  const breadcrumbRoot = useBreadcrumbRoot();
  const found = useAppelACandidaturesQuery(props.appelId);

  return (
    <Breadcrumb
      ariaLabel={formatMessage({ defaultMessage: "Fil d'Ariane du document de l'appel à candidatures" })}
      breadcrumb={{
        currentPageLabel: props.currentPageLabel,
        segments: [
          ...breadcrumbRoot,
          {
            label: formatMessage({ defaultMessage: 'Appels à candidatures' }),
            to: ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES,
          },
          ...(found.data
            ? [
                {
                  label: found.data.title,
                  to: generatePath(ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_DETAILS, {
                    appelId: props.appelId,
                  }),
                },
              ]
            : []),
        ],
      }}
      id="appel-a-candidatures-document-breadcrumb"
    />
  );
}
