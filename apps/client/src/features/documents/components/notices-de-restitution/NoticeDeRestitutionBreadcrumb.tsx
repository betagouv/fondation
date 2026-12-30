import { useMemo } from 'react';
import { useIntl } from 'react-intl';
import { generatePath, matchPath, useLocation } from 'react-router';

import { useBreadcrumbRoot } from '@/shared/hooks/useBreadcrumbRoot';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import { ROUTE_PATHS } from '@/utils/route-path.utils';

export function NoticeDeRestitutionBreadcrumb() {
  const { formatMessage } = useIntl();
  const breadcrumbRoot = useBreadcrumbRoot();
  const { pathname } = useLocation();

  const label = useMemo(() => {
    if (matchPath({ path: ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_NEW }, pathname)) {
      return formatMessage({ defaultMessage: `Génération d'une notice` });
    }

    if (matchPath({ path: ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_UPDATE }, pathname)) {
      return formatMessage({ defaultMessage: `Données d'une notice` });
    }

    if (matchPath({ path: ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_EDIT }, pathname)) {
      return formatMessage({ defaultMessage: `Texte d'une notice` });
    }

    return formatMessage({ defaultMessage: `Validation d'une notice` });
  }, [formatMessage, pathname]);

  return (
    <Breadcrumb
      ariaLabel={formatMessage({ defaultMessage: `Fil d'Ariane du secrétariat général` })}
      breadcrumb={{
        currentPageLabel: label,
        segments: [
          ...breadcrumbRoot,
          {
            label: formatMessage({ defaultMessage: 'Restitutions' }),
            to: generatePath(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_A_RESTITUER),
          },
        ],
      }}
      id="notice-de-restitution-breadcrumb"
    />
  );
}
