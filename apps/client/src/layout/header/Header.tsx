import Badge from '@codegouvfr/react-dsfr/Badge';
import Button from '@codegouvfr/react-dsfr/Button';
import Header from '@codegouvfr/react-dsfr/Header';
import type { MainNavigationProps } from '@codegouvfr/react-dsfr/MainNavigation';
import clsx from 'clsx';
import { useCallback } from 'react';
import { useIntl } from 'react-intl';
import { matchPath, useLocation } from 'react-router';

import { useIsAdmin, useIsSg } from '@/features/auth/hooks/roles.hook';
import { NewsHeaderButton } from '@/features/news/components/NewsHeaderButton';
import { NewsSidePanel } from '@/features/news/components/NewsSidePanel';
import { NewsPanelProvider } from '@/features/news/context/news-panel.context';
import { SurveyHeaderButton } from '@/features/survey/components/SurveyHeaderButton';
import { HelpPageButton } from '@/pages/help/HelpPageButton';
import { useArchivedSession } from '@/shared/context/archived-session';
import { usePouvoirDeProposition } from '@/shared/hooks/usePouvoirDeProposition';
import { areCallsForApplicationsReleased } from '@/utils/release.utils';
import { ROUTE_PATHS, type FondationPath } from '@/utils/route-path.utils';
import { useUser } from '@queries/auth.queries';

import { Avatar } from './Avatar';
import { LolfiCsm } from './LolfiCsm';
import { ManageSessionsLink } from './ManageSessionsLink';
import { useHeaderBrand } from './useHeaderBrand';

const NAV_ICON_CLASS = "before:mr-2 before:size-5! before:align-middle before:content-['']";

/** off for the release: these pages only say they are to come */
const SHOW_UPCOMING_CSM_PAGES = false;

function useRouteMatcher() {
  const { pathname } = useLocation();
  return useCallback(
    (patterns: readonly FondationPath[], options?: { end: boolean }) => {
      return patterns.some(
        (pattern) => matchPath({ end: false, path: pattern, ...options }, pathname) !== null,
      );
    },
    [pathname],
  );
}

/** the DSFR only folds a menu on a full page load: after a client-side navigation it would stay open */
function foldMenus() {
  document
    .querySelectorAll<HTMLButtonElement>('.fr-header .fr-nav__btn[aria-expanded="true"]')
    .forEach((button) => button.click());
}

export const AppHeader = () => {
  const { formatMessage } = useIntl();
  const brand = useHeaderBrand();
  const { pathname } = useLocation();
  const routeMatches = useRouteMatcher();
  const { user } = useUser();
  const isUserSg = useIsSg();
  const isUserAdmin = useIsAdmin();
  const { isArchived } = useArchivedSession();

  const pouvoir = usePouvoirDeProposition();
  const shouldShowNavBar = !!user && pathname !== ROUTE_PATHS.LOGIN;

  const magistratSearchItem = (path: FondationPath): MainNavigationProps.Item => ({
    className: 'lg:ml-auto!',
    isActive: routeMatches([path], { end: true }),
    linkProps: { to: path, viewTransition: true },
    text: (
      <span className="fr-icon-search-line inline-flex items-center gap-2 before:size-4!">
        {formatMessage({ defaultMessage: 'Rechercher un magistrat' })}
      </span>
    ),
  });

  const isMemberArchives = isArchived || routeMatches([ROUTE_PATHS.TRANSPARENCES.ARCHIVED_SESSIONS]);
  const memberNavigation: MainNavigationProps.Item[] = [
    {
      isActive: routeMatches([ROUTE_PATHS.TRANSPARENCES.DASHBOARD]) && !isMemberArchives,
      linkProps: { to: ROUTE_PATHS.TRANSPARENCES.DASHBOARD, viewTransition: true },
      text: formatMessage({ defaultMessage: 'Accueil' }),
    },
    {
      isActive: isMemberArchives,
      linkProps: { to: ROUTE_PATHS.TRANSPARENCES.ARCHIVED_SESSIONS, viewTransition: true },
      text: formatMessage({ defaultMessage: 'Archives' }),
    },
    magistratSearchItem(ROUTE_PATHS.MEMBER.MAGISTRAT_SEARCH),
  ];

  const sgNavigation: MainNavigationProps.Item[] = [
    {
      isActive:
        routeMatches([ROUTE_PATHS.SG.GDS.MANAGE_SESSION, ROUTE_PATHS.SG.GDS.SESSION_ID]) && !isArchived,
      linkProps: { to: ROUTE_PATHS.SG.GDS.MANAGE_SESSION, viewTransition: true },
      text: <ManageSessionsLink />,
    },
    {
      isActive: routeMatches([
        ROUTE_PATHS.SG.GDS.PRESENTATIONS_AGENDAS,
        ROUTE_PATHS.SG.GDS.PRESENTATIONS_NEW,
        ROUTE_PATHS.SG.GDS.PRESENTATIONS_PAST,
        ROUTE_PATHS.SG.GDS.PRESENTATIONS_READY,
        ROUTE_PATHS.SG.GDS.PRESENTATIONS_UPDATE,
      ]),
      linkProps: { to: ROUTE_PATHS.SG.GDS.PRESENTATIONS_AGENDAS, viewTransition: true },
      text: formatMessage({ defaultMessage: `Restitutions` }),
    },
    {
      isActive: routeMatches([ROUTE_PATHS.SG.GDS.FOLLOWED_UP_OBSERVATIONS]),
      linkProps: { to: ROUTE_PATHS.SG.GDS.FOLLOWED_UP_OBSERVATIONS, viewTransition: true },
      text: formatMessage({ defaultMessage: 'Suivi des observations' }),
    },
    {
      isActive: isArchived || routeMatches([ROUTE_PATHS.SG.GDS.ARCHIVED_SESSIONS]),
      linkProps: { to: ROUTE_PATHS.SG.GDS.ARCHIVED_SESSIONS, viewTransition: true },
      text: formatMessage({ defaultMessage: 'Archives' }),
    },
  ];

  const csmNavigation: MainNavigationProps.Item[] = [
    {
      isActive: routeMatches([ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES]),
      linkProps: { to: ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES, viewTransition: true },
      text: formatMessage({ defaultMessage: 'Veille des postes' }),
    },
    ...(areCallsForApplicationsReleased()
      ? [
          {
            isActive: routeMatches([ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS]),
            linkProps: { to: ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS, viewTransition: true },
            text: formatMessage({ defaultMessage: 'Appels à candidatures' }),
          },
        ]
      : []),
    ...(SHOW_UPCOMING_CSM_PAGES
      ? [
          {
            isActive: routeMatches([ROUTE_PATHS.SG.CSM.SELECTION_PROCESS]),
            linkProps: { to: ROUTE_PATHS.SG.CSM.SELECTION_PROCESS, viewTransition: true },
            text: formatMessage({ defaultMessage: 'Processus de sélection' }),
          },
        ]
      : []),
  ];

  const sgCommonNavigation: MainNavigationProps.Item[] = [
    {
      isActive: routeMatches([ROUTE_PATHS.SG.MANAGE_MEMBERS]),
      linkProps: { to: ROUTE_PATHS.SG.MANAGE_MEMBERS, viewTransition: true },
      text: formatMessage({ defaultMessage: 'Gérer les membres' }),
    },
    // PROTOTYPE FON-959
    { isActive: false, linkProps: { to: ROUTE_PATHS.SG.DASHBOARD }, text: 'Agenda' },
  ];
  if (isUserAdmin) {
    sgCommonNavigation.push({
      isActive: routeMatches([
        ROUTE_PATHS.ADMIN.LIST_JOBS,
        ROUTE_PATHS.ADMIN.DETAILS_JOB,
        ROUTE_PATHS.ADMIN.INGEST_LOLFI,
        ROUTE_PATHS.ADMIN.USERS,
        ROUTE_PATHS.ADMIN.USER_DETAIL,
        ROUTE_PATHS.ADMIN.SURVEYS,
        ROUTE_PATHS.ADMIN.FEEDBACKS,
        ROUTE_PATHS.ADMIN.HELP,
        ROUTE_PATHS.ADMIN.API_CLIENTS,
        ROUTE_PATHS.ADMIN.ACTION_LOG,
      ]),
      menuLinks: [
        {
          isActive: routeMatches([ROUTE_PATHS.ADMIN.INGEST_LOLFI]),
          linkProps: { onClick: foldMenus, to: ROUTE_PATHS.ADMIN.INGEST_LOLFI, viewTransition: true },
          text: (
            <span className={clsx('fr-icon-upload-2-line', NAV_ICON_CLASS)}>
              {formatMessage({ defaultMessage: 'Importer une archive LOLFI' })}
            </span>
          ),
        },
        {
          isActive: routeMatches([ROUTE_PATHS.ADMIN.LIST_JOBS, ROUTE_PATHS.ADMIN.DETAILS_JOB]),
          linkProps: { onClick: foldMenus, to: ROUTE_PATHS.ADMIN.LIST_JOBS, viewTransition: true },
          text: (
            <span className={clsx('ri-history-line', NAV_ICON_CLASS)}>
              {formatMessage({ defaultMessage: 'Suivre les ingestions' })}
            </span>
          ),
        },
        {
          isActive: routeMatches([ROUTE_PATHS.ADMIN.USERS, ROUTE_PATHS.ADMIN.USER_DETAIL]),
          linkProps: { onClick: foldMenus, to: ROUTE_PATHS.ADMIN.USERS, viewTransition: true },
          text: (
            <span className={clsx('ri-user-settings-line', NAV_ICON_CLASS)}>
              {formatMessage({ defaultMessage: 'Gérer les utilisateurs' })}
            </span>
          ),
        },
        {
          isActive: routeMatches([ROUTE_PATHS.ADMIN.SURVEYS]),
          linkProps: { onClick: foldMenus, to: ROUTE_PATHS.ADMIN.SURVEYS, viewTransition: true },
          text: (
            <span className={clsx('fr-icon-feedback-line', NAV_ICON_CLASS)}>
              {formatMessage({ defaultMessage: 'Consulter les avis' })}
            </span>
          ),
        },
        {
          isActive: routeMatches([ROUTE_PATHS.ADMIN.FEEDBACKS]),
          linkProps: { onClick: foldMenus, to: ROUTE_PATHS.ADMIN.FEEDBACKS, viewTransition: true },
          text: (
            <span className={clsx('fr-icon-question-answer-line', NAV_ICON_CLASS)}>
              {formatMessage({ defaultMessage: 'Traiter les retours utilisateurs' })}
            </span>
          ),
        },
        {
          isActive: routeMatches([ROUTE_PATHS.ADMIN.HELP]),
          linkProps: { onClick: foldMenus, to: ROUTE_PATHS.ADMIN.HELP, viewTransition: true },
          text: (
            <span className={clsx('fr-icon-questionnaire-line', NAV_ICON_CLASS)}>
              {formatMessage({ defaultMessage: "Rédiger le centre d'aide" })}
            </span>
          ),
        },
        {
          isActive: routeMatches([ROUTE_PATHS.ADMIN.ACTION_LOG]),
          linkProps: { onClick: foldMenus, to: ROUTE_PATHS.ADMIN.ACTION_LOG, viewTransition: true },
          text: (
            <span className={clsx('ri-file-list-3-line', NAV_ICON_CLASS)}>
              {formatMessage({ defaultMessage: 'Consulter le journal des actions' })}
            </span>
          ),
        },
        ...(user?.canManageApiClients
          ? [
              {
                isActive: routeMatches([ROUTE_PATHS.ADMIN.API_CLIENTS]),
                linkProps: { onClick: foldMenus, to: ROUTE_PATHS.ADMIN.API_CLIENTS, viewTransition: true },
                text: (
                  <span className={clsx('ri-key-2-line', NAV_ICON_CLASS)}>
                    {formatMessage({ defaultMessage: 'Gérer les clients API' })}
                  </span>
                ),
              },
            ]
          : []),
      ],
      text: (
        <span className={clsx('ri-admin-line', NAV_ICON_CLASS)}>
          {formatMessage({ defaultMessage: 'Administration' })}
        </span>
      ),
    });
  }
  sgCommonNavigation.push(magistratSearchItem(ROUTE_PATHS.SG.MAGISTRAT_SEARCH));
  const navigation = !shouldShowNavBar
    ? []
    : !isUserSg
      ? memberNavigation
      : pouvoir === 'GDS'
        ? [...sgNavigation, ...sgCommonNavigation]
        : pouvoir === 'CSM'
          ? [...csmNavigation, ...sgCommonNavigation]
          : sgCommonNavigation;

  return (
    <NewsPanelProvider>
      <Header
        {...brand}
        className="[view-transition-name:app-header]"
        // the DSFR spaces a menu of 2 to 4 entries with a left margin, which also beats the search's ml-auto
        classes={{ menu: 'lg:[&_.fr-nav>ul]:gap-2 lg:[&_.fr-nav>ul>li:not(:last-child)]:ml-0!' }}
        navigation={navigation}
        quickAccessItems={[
          // PROTOTYPE FON-959: the way in for a member
          ...(isUserSg
            ? []
            : [
                <Button className="fr-mb-0 self-center" iconId="fr-icon-calendar-line" key="header agenda">
                  Agenda{' '}
                  <Badge as="span" className="fr-ml-1v before:m-0! before:content-['']" severity="new" small>
                    3
                  </Badge>
                </Button>,
              ]),
          <LolfiCsm key="header lolfi link" />,
          <NewsHeaderButton key="header news button" />,
          <HelpPageButton key="header help link" />,
          <SurveyHeaderButton key="header survey link" />,
          <Avatar key="header avatar" />,
        ]}
      />
      {/* outside the quick access items, which react-dsfr renders twice */}
      <NewsSidePanel />
    </NewsPanelProvider>
  );
};
