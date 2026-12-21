import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from 'nuqs/adapters/testing';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import * as $api from '@api/sdk';
import type {
  FoundApplicationDto,
  ListedApplicationsDto,
  ListedCallForApplicationsPostsDto,
} from '@api/types';

import { PostApplications } from './PostApplications';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);

type Group = ListedCallForApplicationsPostsDto['groups'][number];
type Post = Group['posts'][number];
type Application = ListedApplicationsDto['items'][number];

const GRASSE: Post = {
  activeApplicationCount: 2,
  id: 'TJ  GRASSE',
  label: 'Président – Tribunal judiciaire de Grasse',
};
const NICE: Post = {
  activeApplicationCount: 0,
  id: 'TJ  NICE',
  label: 'Président – Tribunal judiciaire de Nice',
};

const ACTIVE: Application = {
  closedOn: null,
  id: 'application-1',
  magistrat: { id: 'magistrat-1', lolfiId: '12345', name: 'GAUTHIER Isabelle (ép. ROBERT)' },
  magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
  modifiedOn: null,
  status: { id: 'ACTIVE', label: 'Active' },
  submittedOn: { day: 2, month: 12, year: 2026 },
  withdrawnOn: null,
};

const AGEN: Post = {
  activeApplicationCount: 1,
  id: 'CA  AGEN',
  label: "Premier président – Cour d'appel d'Agen",
};

function onlyGroup(posts: Post[]): Group[] {
  return [{ id: 'ALL', label: 'Poste', posts }];
}

function groups(items: Group[]) {
  return vi
    .spyOn($api.callsForApplications, 'listCallForApplicationsPosts')
    .mockResolvedValue({ data: { groups: items } satisfies ListedCallForApplicationsPostsDto } as never);
}

function posts(items: Post[]) {
  return groups(onlyGroup(items));
}

function applications(items: Application[]) {
  return vi.spyOn($api.callsForApplications, 'listApplications').mockResolvedValue({
    data: { currentPageIndex: 1, items, totalCount: items.length } satisfies ListedApplicationsDto,
  } as never);
}

function foundApplication() {
  return vi.spyOn($api.callsForApplications, 'findApplication').mockResolvedValue({
    data: {
      attachment: null,
      call: { deadline: null, id: 'call-1', label: 'Appel à candidatures général', publishedOn: null },
      closedOn: null,
      contact: { email: 'isabelle.gauthier@example.fr', phone: '06 12 34 56 78' },
      magistrat: { name: 'GAUTHIER Isabelle (ép. ROBERT)' },
      magistratStatus: ACTIVE.magistratStatus,
      modifiedOn: null,
      priorProfession: null,
      relatedMagistrats: [],
      spouse: null,
      status: ACTIVE.status,
      submittedOn: ACTIVE.submittedOn,
      targetPosition: null,
      withdrawnOn: null,
    } satisfies FoundApplicationDto,
  } as never);
}

function renderPostApplications(searchParams = '', onUrlUpdate?: OnUrlUpdateFunction) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={client}>
        <NuqsTestingAdapter hasMemory onUrlUpdate={onUrlUpdate} searchParams={searchParams}>
          <MemoryRouter initialEntries={['/secretariat-general/csm/appels-a-candidature/call-1']}>
            <PostApplications callId="call-1" />
          </MemoryRouter>
        </NuqsTestingAdapter>
      </QueryClientProvider>
    </IntlProvider>,
  );
  return client;
}

describe('PostApplications', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lists the applications of the post chosen', async () => {
    posts([NICE, GRASSE]);
    const list = applications([ACTIVE]);
    renderPostApplications();
    const user = userEvent.setup();

    await user.type(await screen.findByRole('combobox', { name: 'Poste' }), 'Grasse');
    await user.click(
      await screen.findByRole('option', {
        name: /Président – Tribunal judiciaire de Grasse\s*2 candidatures actives/,
      }),
    );

    expect(await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();
    expect(screen.getByText('12345')).toBeInTheDocument();
    expect(list).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        path: { callId: 'call-1' },
        query: expect.objectContaining({ postId: 'TJ  GRASSE' }),
      }),
    );
  });

  it('keeps the posts and the applications loaded when a refresh of the posts fails', async () => {
    const load = posts([NICE, GRASSE]);
    applications([ACTIVE]);
    const client = renderPostApplications('?poste=TJ++GRASSE');
    expect(await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();

    load.mockRejectedValue(new Error('refresh failed'));
    await act(() => client.refetchQueries());

    expect(screen.getByRole('combobox', { name: 'Poste' })).toHaveValue(
      'Président – Tribunal judiciaire de Grasse',
    );
    expect(screen.getByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();
    expect(screen.queryByText(/n'ont pas pu être chargés/)).not.toBeInTheDocument();
  });

  it('retries the posts of the call that could not be loaded', async () => {
    const load = vi
      .spyOn($api.callsForApplications, 'listCallForApplicationsPosts')
      .mockRejectedValueOnce(new Error('down'));
    const list = applications([ACTIVE]);
    renderPostApplications('?poste=TJ++GRASSE');
    const user = userEvent.setup();

    expect(await screen.findByText("Les postes de l'appel n'ont pas pu être chargés")).toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();

    load.mockResolvedValue({ data: { groups: onlyGroup([NICE, GRASSE]) } } as never);
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();
  });

  it('says the call targets no post', async () => {
    groups([]);
    const list = applications([]);
    renderPostApplications();

    expect(await screen.findByText("L'appel ne vise aucun poste")).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();
  });

  it('asks for a post again once the one chosen is cleared', async () => {
    posts([NICE, GRASSE]);
    applications([ACTIVE]);
    renderPostApplications('?poste=TJ++GRASSE');
    const user = userEvent.setup();
    expect(await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();

    await user.clear(screen.getByRole('combobox', { name: 'Poste' }));

    expect(await screen.findByText('Choisissez un poste pour voir ses candidatures')).toBeInTheDocument();
    expect(screen.queryByText('GAUTHIER Isabelle (ép. ROBERT)')).not.toBeInTheDocument();
  });

  it('asks for a post before listing applications', async () => {
    posts([NICE, GRASSE]);
    const list = applications([ACTIVE]);
    renderPostApplications();

    expect(await screen.findByText('Choisissez un poste pour voir ses candidatures')).toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();
  });

  it('opens on the post named in the address', async () => {
    posts([NICE, GRASSE]);
    const list = applications([ACTIVE]);
    renderPostApplications('?poste=TJ++GRASSE');

    expect(await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Poste' })).toHaveValue(
      'Président – Tribunal judiciaire de Grasse',
    );
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ query: expect.objectContaining({ postId: 'TJ  GRASSE' }) }),
    );
  });

  it('offers one selector per group of posts and empties the others once a post is chosen in one', async () => {
    groups([
      { id: 'FIRST_PRESIDENT', label: "Premier président de cour d'appel", posts: [AGEN] },
      { id: 'PRESIDENT', label: 'Président de tribunal', posts: [GRASSE, NICE] },
    ]);
    applications([ACTIVE]);
    renderPostApplications('?poste=CA++AGEN');
    const user = userEvent.setup();
    const firstPresidents = await screen.findByRole('combobox', {
      name: "Premier président de cour d'appel",
    });
    expect(firstPresidents).toHaveValue("Premier président – Cour d'appel d'Agen");

    await user.type(screen.getByRole('combobox', { name: 'Président de tribunal' }), 'Grasse');
    await user.click(await screen.findByRole('option', { name: /Tribunal judiciaire de Grasse/ }));

    expect(screen.getByRole('combobox', { name: 'Président de tribunal' })).toHaveValue(
      'Président – Tribunal judiciaire de Grasse',
    );
    expect(firstPresidents).toHaveValue('');
  });

  it('keeps the post chosen in a selector when the text typed in another one is erased', async () => {
    groups([
      { id: 'FIRST_PRESIDENT', label: "Premier président de cour d'appel", posts: [AGEN] },
      { id: 'PRESIDENT', label: 'Président de tribunal', posts: [GRASSE, NICE] },
    ]);
    applications([ACTIVE]);
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPostApplications('?poste=CA++AGEN', onUrlUpdate);
    const user = userEvent.setup();
    expect(await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();

    const presidents = screen.getByRole('combobox', { name: 'Président de tribunal' });
    await user.type(presidents, 'Gr');
    await user.clear(presidents);
    await user.keyboard('{Escape}');

    expect(screen.getByRole('combobox', { name: "Premier président de cour d'appel" })).toHaveValue(
      "Premier président – Cour d'appel d'Agen",
    );
    expect(screen.getByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();
    expect(onUrlUpdate).not.toHaveBeenCalled();
  });

  it('lists the applications of the only post of the call without a selector', async () => {
    posts([GRASSE]);
    applications([ACTIVE]);
    renderPostApplications();

    expect(await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('gives the day of the withdrawal of an inactive application, reachable by keyboard', async () => {
    posts([GRASSE]);
    applications([
      {
        ...ACTIVE,
        status: { id: 'INACTIVE', label: 'Retirée' },
        withdrawnOn: { day: 3, month: 12, year: 2026 },
      },
    ]);
    renderPostApplications();
    const user = userEvent.setup();

    const inactive = (await screen.findByText('Retirée')).closest('[tabindex="0"]');
    // the link to the magistrat comes first in the row
    await user.tab();
    await user.tab();

    expect(inactive).toHaveFocus();
    expect(inactive).toHaveAccessibleDescription('Candidature retirée le 03/12/2026');
  });

  it('sets a closed application apart from a withdrawn one and gives the day it was closed', async () => {
    posts([GRASSE]);
    applications([
      {
        ...ACTIVE,
        closedOn: { day: 5, month: 12, year: 2026 },
        status: { id: 'CLOSED', label: 'Close' },
      },
      {
        ...ACTIVE,
        id: 'application-2',
        magistrat: { id: 'magistrat-2', lolfiId: '67890', name: 'MARTIN Paul' },
        status: { id: 'INACTIVE', label: 'Retirée' },
        withdrawnOn: { day: 3, month: 12, year: 2026 },
      },
    ]);
    renderPostApplications();

    const closed = await screen.findByText('Close');
    expect(closed).toHaveClass('fr-badge--purple-glycine');
    expect(screen.getByText('Retirée')).not.toHaveClass('fr-badge--purple-glycine');
    expect(closed.closest('[tabindex="0"]')).toHaveAccessibleDescription(
      'Candidature close le 05/12/2026 par la nomination du magistrat',
    );
  });

  it('marks only the applications whose magistrat status is unverified', async () => {
    posts([GRASSE]);
    applications([
      ACTIVE,
      {
        ...ACTIVE,
        id: 'application-2',
        magistrat: { id: 'magistrat-2', lolfiId: '67890', name: 'MARTIN Paul' },
        magistratStatus: { id: 'UNVERIFIED', label: 'Statut non vérifié' },
      },
    ]);
    renderPostApplications();

    const unverified = (await screen.findByText('MARTIN Paul')).closest('[role="row"]');
    expect(unverified).toHaveTextContent('Statut non vérifié');
    expect(screen.getByText('GAUTHIER Isabelle (ép. ROBERT)').closest('[role="row"]')).not.toHaveTextContent(
      /Statut/,
    );
  });

  it('links each applicant to the page of the magistrat', async () => {
    posts([GRASSE]);
    applications([ACTIVE]);
    renderPostApplications();

    expect(await screen.findByRole('link', { name: 'GAUTHIER Isabelle (ép. ROBERT)' })).toHaveAttribute(
      'href',
      '/secretariat-general/magistrats/magistrat-1',
    );
  });

  it('writes the day of the last change of an application under its deposit', async () => {
    posts([GRASSE]);
    applications([{ ...ACTIVE, modifiedOn: { day: 4, month: 12, year: 2026 } }]);
    renderPostApplications();

    expect((await screen.findByText('02/12/2026')).closest('[role="cell"]')).toHaveTextContent(
      '02/12/2026Modifiée le 04/12/2026',
    );
  });

  it('opens an application in a panel named in the address', async () => {
    posts([GRASSE]);
    applications([ACTIVE]);
    const find = foundApplication();
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPostApplications('', onUrlUpdate);
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('button', { name: 'Voir la candidature de GAUTHIER Isabelle (ép. ROBERT)' }),
    );

    expect(await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' })).toBeInTheDocument();
    expect(find).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ path: { applicationId: 'application-1', callId: 'call-1' } }),
    );
    expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get('candidature')).toBe('application-1');
  });

  it('moves to the next application beside the table and gives the focus to it once closed', async () => {
    const martin = {
      ...ACTIVE,
      id: 'application-2',
      magistrat: { ...ACTIVE.magistrat, name: 'MARTIN Paul' },
    };
    posts([GRASSE]);
    applications([ACTIVE, martin]);
    const find = foundApplication();
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPostApplications('', onUrlUpdate);
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('button', { name: 'Voir la candidature de GAUTHIER Isabelle (ép. ROBERT)' }),
    );
    const panel = await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' });
    expect(within(panel).getByRole('button', { name: 'Précédent' })).toBeDisabled();
    expect(screen.queryByRole('columnheader', { name: 'Actions' })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Statut' })).not.toBeInTheDocument();
    expect(within(screen.getByRole('table')).getAllByRole('row')[1]).toHaveClass(
      'bg-(--background-alt-blue-france)',
    );

    await user.click(within(panel).getByRole('button', { name: 'Suivant' }));

    expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get('candidature')).toBe('application-2');
    await waitFor(() =>
      expect(find).toHaveBeenLastCalledWith(
        expect.objectContaining({ path: { applicationId: 'application-2', callId: 'call-1' } }),
      ),
    );
    expect(within(panel).getByRole('button', { name: 'Suivant' })).toBeDisabled();

    await user.click(within(panel).getByRole('button', { name: 'Fermer' }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Voir la candidature de MARTIN Paul' })).toHaveFocus(),
    );
  });

  it('opens again the application named in the address', async () => {
    posts([NICE, GRASSE]);
    applications([ACTIVE]);
    foundApplication();
    renderPostApplications('?poste=TJ++GRASSE&candidature=application-1');

    expect(await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' })).toBeInTheDocument();
  });

  it('closes the application once another post is chosen', async () => {
    posts([NICE, GRASSE]);
    applications([ACTIVE]);
    foundApplication();
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPostApplications('?poste=TJ++GRASSE&candidature=application-1', onUrlUpdate);
    const user = userEvent.setup();
    await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' });

    // by keyboard: a click outside the panel would close it on its own
    act(() => screen.getByRole('combobox', { name: 'Poste' }).focus());
    await user.keyboard('{Control>}a{/Control}Nice');
    await screen.findByRole('option', { name: /Tribunal judiciaire de Nice/ });
    await user.keyboard('{ArrowDown}{Enter}');

    expect(screen.queryByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' })).not.toBeInTheDocument();
    expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get('poste')).toBe('TJ  NICE');
    expect(onUrlUpdate.mock.lastCall?.[0].searchParams.has('candidature')).toBe(false);
  });

  it('says a post received no application', async () => {
    posts([GRASSE]);
    applications([]);
    renderPostApplications();

    expect(await screen.findByText('Aucune candidature pour ce poste')).toBeInTheDocument();
  });

  it('counts every application of the post, not only those of the pages loaded', async () => {
    posts([GRASSE]);
    vi.spyOn($api.callsForApplications, 'listApplications').mockResolvedValue({
      data: {
        currentPageIndex: 1,
        items: [ACTIVE],
        nextPageIndex: 2,
        totalCount: 25,
      } satisfies ListedApplicationsDto,
    } as never);
    renderPostApplications();

    expect(await screen.findByText('25 candidatures')).toBeInTheDocument();
  });
});
