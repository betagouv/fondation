import { useEffect, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { matchPath, Outlet, useLocation } from 'react-router';

import { CreateAppelACandidaturesButton } from '@/features/appels-a-candidatures/components/CreateAppelACandidaturesButton';
import { PinnedHeader } from '@/shared/components/pinned-header';
import { useBreadcrumbRoot } from '@/shared/hooks/useBreadcrumbRoot';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import { LinkTab, LinkTabs } from '@/shared/ui/link-tabs';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { useAppelsACandidaturesCountQuery } from '@queries/appels-a-candidatures.queries';
import { useUser } from '@queries/auth.queries';
import { useUnrecognisedMagistratEmailsCountQuery } from '@queries/magistrats.queries';

import type { AppelsACandidaturesOutletContext } from './appels-a-candidatures-outlet-context.type';

// the title, the filters and the tabs stay in place from one tab to the other, the focus on the tab with them
export function AppelsACandidaturesPage() {
  const { formatMessage } = useIntl();
  const breadcrumbRoot = useBreadcrumbRoot();
  const { pathname, state } = useLocation();
  const isUnrecognisedEmailsTab = matchPath(
    ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_UNRECOGNISED_EMAILS,
    pathname,
  );
  const [filtersSlot, setFiltersSlot] = useState<HTMLDivElement | null>(null);
  const ongoingCount = useAppelsACandidaturesCountQuery('ONGOING');
  const pastCount = useAppelsACandidaturesCountQuery('PAST');
  const canManageMagistratEmails = !!useUser().user?.canManageMagistratEmails;
  const unrecognisedEmailsCount = useUnrecognisedMagistratEmailsCountQuery({
    enabled: canManageMagistratEmails,
  });
  const titleRef = useRef<HTMLHeadingElement>(null);

  // an appel deleted from its page sends the focus back to this title
  useEffect(() => {
    if ((state as { focusTitle?: boolean } | null)?.focusTitle) titleRef.current?.focus();
  }, [state]);

  return (
    <>
      <div className="fr-container">
        <Breadcrumb
          ariaLabel={formatMessage({ defaultMessage: "Fil d'Ariane des appels à candidatures" })}
          breadcrumb={{
            currentPageLabel: formatMessage({ defaultMessage: 'Appels à candidatures' }),
            segments: breadcrumbRoot,
          }}
          className="fr-mt-8v fr-mb-0"
          id="appels-a-candidatures-breadcrumb"
        />
      </div>
      <PinnedHeader
        bar={() => (
          <div className="fr-container flex flex-col gap-y-4">
            <div className="flex items-center justify-between gap-4">
              <h1 className="fr-h3 fr-mb-0" ref={titleRef} tabIndex={-1}>
                <FormattedMessage defaultMessage="Appels à candidatures" />
              </h1>
              <CreateAppelACandidaturesButton />
            </div>
            {isUnrecognisedEmailsTab ? (
              <p className="fr-mb-0 min-h-12 text-sm leading-6 text-(--text-mention-grey)">
                <FormattedMessage defaultMessage="Adresses avec lesquelles un magistrat n'a pas pu se connecter au site du CSM ces 30 derniers jours." />
                <br />
                <FormattedMessage defaultMessage="Il pourra se connecter une fois l'adresse rattachée à sa fiche." />
              </p>
            ) : (
              // as high as the explanation of the other tab so that the table stays in place
              <div className="min-h-12" ref={setFiltersSlot} />
            )}
            <LinkTabs ariaLabel={formatMessage({ defaultMessage: 'Onglets des appels à candidatures' })}>
              <LinkTab
                count={ongoingCount}
                label={formatMessage({ defaultMessage: 'En cours' })}
                to={ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_ONGOING}
              />
              <LinkTab
                count={pastCount}
                label={formatMessage({ defaultMessage: 'Passés' })}
                to={ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_PAST}
              />
              {canManageMagistratEmails ? (
                <LinkTab
                  className="ml-auto"
                  count={unrecognisedEmailsCount}
                  label={formatMessage({ defaultMessage: 'Adresses à rattacher' })}
                  to={ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_UNRECOGNISED_EMAILS}
                />
              ) : null}
            </LinkTabs>
          </div>
        )}
        barClassName="fr-pt-6v"
        contentClassName="fr-container fr-mt-6v fr-mb-8v"
      >
        <Outlet context={{ filtersSlot } satisfies AppelsACandidaturesOutletContext} />
      </PinnedHeader>
    </>
  );
}
