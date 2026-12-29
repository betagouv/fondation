import { startReactDsfr } from '@codegouvfr/react-dsfr/spa';
import { prDsfrLoaded } from '@codegouvfr/react-dsfr/start';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { generatePath, MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ArchivedSessionContext } from '@/shared/context/archived-session';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import { authKeys } from '@queries/auth.queries';
import { sessionKeys } from '@queries/nomination-sessions.queries';

import { AppHeader } from './Header';

// the script of the DSFR, as main.tsx starts it, unfolds and folds the mobile menu.
// It reads the breakpoints and the support of aspect-ratio, which jsdom lacks
vi.stubGlobal('matchMedia', () => ({
  addEventListener() {},
  addListener() {},
  matches: false,
  removeEventListener() {},
  removeListener() {},
}));
vi.stubGlobal('CSS', { supports: () => true });
startReactDsfr({ defaultColorScheme: 'light' });
await prDsfrLoaded;

const SG_USER = {
  displayedRole: { label: 'Secrétaire générale adjointe' },
  firstName: 'Sophie',
  id: 'sg-1',
  lastName: 'Bernard',
  role: 'SECRETARIAT_GENERAL',
};

const MEMBRE_USER = {
  displayedRole: { label: 'Membre commun' },
  firstName: 'Nadia',
  id: 'membre-1',
  lastName: 'Lemoine',
  role: 'MEMBRE_COMMUN',
};

function renderHeader(pathname: string, user: object = SG_USER) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(authKeys.introspectSession(), user);
  client.setQueryData(sessionKeys.countUsersNewSessions(), { count: 0 });

  return render(
    <QueryClientProvider client={client}>
      <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
        <ArchivedSessionContext value={{ isArchived: false, setIsArchived: () => {} }}>
          <MemoryRouter initialEntries={[pathname]}>
            <AppHeader />
          </MemoryRouter>
        </ArchivedSessionContext>
      </IntlProvider>
    </QueryClientProvider>,
  );
}

/** the user the introspection answers with once reading the news invalidated it */
function stubNewsApi(introspectedUser: typeof MEMBRE_USER & { hasUnreadNews: boolean }) {
  vi.spyOn($api.news, 'listNewsEditions').mockResolvedValue({
    data: { currentPageIndex: 1, items: [], totalCount: 0 },
  } as never);

  return {
    introspectSession: vi.spyOn($api.auth, 'introspectSession').mockResolvedValue({
      data: { ...introspectedUser, gender: 'FEMALE', userId: introspectedUser.id },
    } as never),
    readNews: vi.spyOn($api.news, 'readNews').mockResolvedValue({ data: undefined } as never),
  };
}

afterEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('AppHeader', () => {
  it.each([
    ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_NEW,
    generatePath(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_UPDATE, { noticeDeRestitutionId: 'notice-1' }),
    generatePath(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_EDIT, { noticeDeRestitutionId: 'notice-1' }),
  ])('highlights Restitutions on the notice page %s', (pathname) => {
    renderHeader(pathname);

    expect(screen.getByRole('link', { name: 'Restitutions' })).toHaveAttribute('aria-current', 'page');
  });

  it.each([
    generatePath(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COUR_D_APPEL_VIVIER, { juridictionId: 'CA  REIMS' }),
    generatePath(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_TRIBUNAL_JUDICIAIRE_VIVIER, {
      juridictionId: 'TJ  REIMS',
    }),
    generatePath(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COUR_DE_CASSATION_VIVIER, { position: 'conseillers' }),
    generatePath(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COUR_DE_CASSATION_CHAMBER_VIVIER, {
      chamber: 'chambre-sociale',
    }),
  ])('highlights Veille des postes on the vivier page %s', (pathname) => {
    renderHeader(pathname);

    expect(screen.getByRole('link', { name: 'Veille des postes' })).toHaveAttribute('aria-current', 'page');
  });

  it.each([
    ROUTE_PATHS.SG.DASHBOARD,
    ROUTE_PATHS.SG.GDS.MANAGE_SESSION,
    ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES,
  ])('offers Gérer les membres on %s', (pathname) => {
    renderHeader(pathname);

    expect(screen.getByRole('link', { name: 'Gérer les membres' })).toBeInTheDocument();
  });

  it.each([
    ['Gérer une session', '/secretariat-general/gds/sessions'],
    ['Gérer les membres', '/secretariat-general/membres'],
  ])('leads the Secrétariat général to %s', (name, href) => {
    renderHeader(ROUTE_PATHS.SG.GDS.MANAGE_SESSION);

    expect(screen.getByRole('link', { name })).toHaveAttribute('href', href);
  });

  it.each([
    ['staging', 1],
    ['production', 0],
  ])('shows the appels à candidatures in %s: %i tab', (deployEnv, count) => {
    vi.stubEnv('VITE_DEPLOY_ENV', deployEnv);
    renderHeader(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES);

    expect(screen.getByRole('link', { name: 'Veille des postes' })).toBeInTheDocument();
    expect(screen.queryAllByRole('link', { name: 'Appels à candidatures' })).toHaveLength(count);
  });

  it('leads an administrator to the import of a LOLFI archive', () => {
    renderHeader(ROUTE_PATHS.SG.DASHBOARD, { ...SG_USER, isAdmin: true });

    expect(screen.getByRole('link', { name: 'Importer une archive LOLFI' })).toHaveAttribute(
      'href',
      '/admin/lolfi',
    );
  });

  it.each([
    [ROUTE_PATHS.TRANSPARENCES.DASHBOARD, MEMBRE_USER],
    [ROUTE_PATHS.SG.DASHBOARD, SG_USER],
  ])('opens a single news panel from each copy of the button on %s', async (pathname, user) => {
    stubNewsApi({ ...user, hasUnreadNews: false });
    renderHeader(pathname, user);

    // react-dsfr renders the quick access items twice: in the header and in the mobile menu
    for (const button of screen.getAllByRole('button', { name: 'Nouveautés' })) {
      await userEvent.click(button);
      const [panel, ...others] = screen.getAllByRole('dialog', { name: 'Nouveautés' });
      expect(others).toEqual([]);
      expect(button).toHaveAttribute('aria-controls', panel!.id);
      await userEvent.click(within(panel!).getByRole('button', { name: 'Fermer' }));
      expect(screen.queryByRole('dialog', { name: 'Nouveautés' })).toBeNull();
    }
  });

  it('folds the mobile menu as it opens the news panel', async () => {
    stubNewsApi({ ...MEMBRE_USER, hasUnreadNews: false });
    renderHeader(ROUTE_PATHS.TRANSPARENCES.DASHBOARD, MEMBRE_USER);
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }));
    const menu = await screen.findByRole('dialog', { name: 'Menu' });

    await userEvent.click(within(menu).getByRole('button', { name: 'Nouveautés' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull());
    expect(screen.getByRole('dialog', { name: 'Nouveautés' })).not.toHaveAttribute('inert');
  });

  it('gives the focus back to the Menu button as the news panel opened from the mobile menu closes', async () => {
    stubNewsApi({ ...MEMBRE_USER, hasUnreadNews: false });
    renderHeader(ROUTE_PATHS.TRANSPARENCES.DASHBOARD, MEMBRE_USER);
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }));
    const menu = await screen.findByRole('dialog', { name: 'Menu' });
    await userEvent.click(within(menu).getByRole('button', { name: 'Nouveautés' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull());

    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('dialog', { name: 'Nouveautés' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveFocus();
  });

  it.each([
    [true, 'Nouveautés non lues'],
    [false, 'Nouveautés'],
  ])('names the news button after hasUnreadNews %s', (hasUnreadNews, name) => {
    renderHeader(ROUTE_PATHS.TRANSPARENCES.DASHBOARD, { ...MEMBRE_USER, hasUnreadNews });

    expect(screen.getAllByRole('button', { name })).toHaveLength(2);
  });

  it.each([
    ['Nadia LEMOINE', 'Membre commun', ROUTE_PATHS.TRANSPARENCES.DASHBOARD, MEMBRE_USER],
    ['Sophie BERNARD', 'Secrétaire générale adjointe', ROUTE_PATHS.SG.DASHBOARD, SG_USER],
    ['Sophie BERNARD', 'Administrateur', ROUTE_PATHS.SG.DASHBOARD, { ...SG_USER, isAdmin: true }],
  ])(
    'heads the avatar menu of %s with the role %s, out of the header',
    async (name, role, pathname, user) => {
      renderHeader(pathname, user);
      expect(screen.queryByText(role)).toBeNull();

      await userEvent.click(screen.getAllByRole('button', { name })[0]!);

      const items = await screen.findByRole('group', { name: role });
      expect(within(items).getByRole('menuitem', { name: 'Mon compte' })).toBeInTheDocument();
    },
  );

  it('reads the news on opening and turns the badge off once the session says so', async () => {
    const { introspectSession, readNews } = stubNewsApi({ ...MEMBRE_USER, hasUnreadNews: false });
    renderHeader(ROUTE_PATHS.TRANSPARENCES.DASHBOARD, { ...MEMBRE_USER, hasUnreadNews: true });

    await userEvent.click(screen.getAllByRole('button', { name: 'Nouveautés non lues' })[0]!);

    expect(await screen.findAllByRole('button', { name: 'Nouveautés' })).toHaveLength(2);
    expect(readNews).toHaveBeenCalledTimes(1);
    expect(introspectSession).toHaveBeenCalledTimes(1);
  });
});
