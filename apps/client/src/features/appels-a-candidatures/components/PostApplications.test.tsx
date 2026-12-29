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
  ListedAppelACandidaturesPostsDto,
} from '@api/types';

import { PostApplications } from './PostApplications';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);

type Group = ListedAppelACandidaturesPostsDto['groups'][number];
type Post = Group['posts'][number];
type Application = ListedApplicationsDto['items'][number];

const GRASSE: Post = {
  activeApplicationCount: 2,
  hasApplications: true,
  id: 'TJ  GRASSE',
  label: 'Président - Tribunal judiciaire de Grasse',
  shortLabel: 'Tribunal judiciaire de Grasse',
};
const NICE: Post = {
  activeApplicationCount: 0,
  hasApplications: false,
  id: 'TJ  NICE',
  label: 'Président - Tribunal judiciaire de Nice',
  shortLabel: 'Tribunal judiciaire de Nice',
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
  hasApplications: true,
  id: 'CA  AGEN',
  label: "Premier président - Cour d'appel d'Agen",
  shortLabel: "Cour d'appel d'Agen",
};
const BY_FUNCTION: Group[] = [
  { id: 'FIRST_PRESIDENT', label: "Premier président de cour d'appel", posts: [AGEN] },
  { id: 'PRESIDENT', label: 'Président de tribunal', posts: [GRASSE, NICE] },
];
const STATUSES: ListedApplicationsDto['statuses'] = [
  { count: 2, id: 'ACTIVE' },
  { count: 1, id: 'INACTIVE' },
  { count: 0, id: 'CLOSED' },
];

function onlyGroup(posts: Post[]): Group[] {
  return [{ id: 'ALL', label: 'Poste', posts }];
}

function groups(items: Group[]) {
  return vi
    .spyOn($api.appelsACandidatures, 'listAppelACandidaturesPosts')
    .mockResolvedValue({ data: { groups: items } satisfies ListedAppelACandidaturesPostsDto } as never);
}

function posts(items: Post[]) {
  return groups(onlyGroup(items));
}

function applications(items: Application[]) {
  return vi.spyOn($api.appelsACandidatures, 'listApplications').mockResolvedValue({
    data: {
      currentPageIndex: 1,
      items,
      statuses: STATUSES,
      totalCount: items.length,
    } satisfies ListedApplicationsDto,
  } as never);
}

function foundApplication(status: FoundApplicationDto['status'] = ACTIVE.status) {
  return vi.spyOn($api.appelsACandidatures, 'findApplication').mockResolvedValue({
    data: {
      appel: { deadline: null, id: 'appel-1', label: 'Appel à candidatures général', publishedOn: null },
      attachment: null,
      closedOn: null,
      comment: null,
      contact: { email: 'isabelle.gauthier@example.fr', phone: '06 12 34 56 78' },
      magistrat: { currentPosition: null, grade: null, name: 'GAUTHIER Isabelle (ép. ROBERT)' },
      magistratStatus: ACTIVE.magistratStatus,
      modifiedOn: null,
      priorProfession: null,
      relatedMagistrats: [],
      spouse: null,
      status,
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
          <MemoryRouter initialEntries={['/secretariat-general/csm/appels-a-candidature/appel-1']}>
            <PostApplications appelId="appel-1" />
          </MemoryRouter>
        </NuqsTestingAdapter>
      </QueryClientProvider>
    </IntlProvider>,
  );
  return client;
}

describe('PostApplications', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lists the applications of the post chosen in the field', async () => {
    groups(BY_FUNCTION);
    const list = applications([ACTIVE]);
    renderPostApplications();
    const user = userEvent.setup();
    const field = await screen.findByRole('combobox', { name: 'Poste' });
    expect(field).toHaveValue("Premier président - Cour d'appel d'Agen");

    await user.clear(field);
    await user.type(field, 'Grasse');
    expect(await screen.findByText('Président de tribunal', { ignore: 'h3' })).toBeInTheDocument();
    await user.click(screen.getByRole('option', { name: /^Tribunal judiciaire de Grasse\s*2 actives$/ }));

    expect(field).toHaveValue('Président - Tribunal judiciaire de Grasse');
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(
        expect.objectContaining({
          path: { appelId: 'appel-1' },
          query: expect.objectContaining({ postId: 'TJ  GRASSE', status: 'ACTIVE' }),
        }),
      ),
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
      'Président - Tribunal judiciaire de Grasse',
    );
    expect(screen.getByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();
    expect(screen.queryByText(/n'ont pas pu être chargés/)).not.toBeInTheDocument();
  });

  it('retries the posts of the appel that could not be loaded', async () => {
    const load = vi
      .spyOn($api.appelsACandidatures, 'listAppelACandidaturesPosts')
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

  it('says the appel targets no post', async () => {
    groups([]);
    const list = applications([]);
    renderPostApplications();

    expect(await screen.findByText("L'appel ne vise aucun poste")).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();
  });

  it('keeps the search when the label of a group is clicked', async () => {
    groups(BY_FUNCTION);
    applications([ACTIVE]);
    renderPostApplications();
    const user = userEvent.setup();
    const field = await screen.findByRole('combobox', { name: 'Poste' });

    await user.clear(field);
    await user.type(field, 'tribunal');
    await user.click(await screen.findByText('Président de tribunal', { ignore: 'h3' }));

    expect(field).toHaveValue('tribunal');
  });

  it('keeps the post chosen when the text of the field is erased', async () => {
    posts([NICE, GRASSE]);
    applications([ACTIVE]);
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPostApplications('?poste=TJ++GRASSE', onUrlUpdate);
    const user = userEvent.setup();
    const field = await screen.findByRole('combobox', { name: 'Poste' });

    await user.clear(field);
    await user.tab();

    await waitFor(() => expect(field).toHaveValue('Président - Tribunal judiciaire de Grasse'));
    expect(screen.getByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();
    expect(onUrlUpdate).not.toHaveBeenCalled();
  });

  it.each([
    { given: 'the first post that received an application', items: [NICE, GRASSE], opened: 'TJ  GRASSE' },
    {
      given: 'the first post of an appel that received none',
      items: [NICE, { ...NICE, id: 'TJ  AUCH' }],
      opened: 'TJ  NICE',
    },
  ])('opens on $given', async ({ items, opened }) => {
    posts(items);
    const list = applications([]);
    renderPostApplications();

    await waitFor(() =>
      expect(list).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ query: expect.objectContaining({ postId: opened }) }),
      ),
    );
  });

  it('keeps the post it opened on when a refresh puts another one first', async () => {
    const load = posts([GRASSE, AGEN]);
    applications([ACTIVE]);
    const client = renderPostApplications();
    const field = await screen.findByRole('combobox', { name: 'Poste' });

    load.mockResolvedValue({ data: { groups: onlyGroup([AGEN, GRASSE]) } } as never);
    await act(() => client.refetchQueries());

    expect(field).toHaveValue('Président - Tribunal judiciaire de Grasse');
  });

  it('lists beside the table only the posts that received applications under their function', async () => {
    groups(BY_FUNCTION);
    const list = applications([ACTIVE]);
    renderPostApplications();
    const user = userEvent.setup();
    const navigation = await screen.findByRole('navigation', { name: 'Postes avec des candidatures' });

    expect(
      within(navigation)
        .getAllByRole('heading')
        .map(({ textContent }) => textContent),
    ).toEqual(["Premier président de cour d'appel", 'Président de tribunal']);
    const buttons = within(navigation).getAllByRole('button');
    expect(buttons.map((button) => button.getAttribute('aria-current'))).toEqual(['true', 'false']);
    expect(buttons[1]).toHaveAccessibleName(/^Tribunal judiciaire de Grasse\s*2 actives$/);
    await user.click(buttons[1]!);

    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(
        expect.objectContaining({ query: expect.objectContaining({ postId: 'TJ  GRASSE' }) }),
      ),
    );
    expect(buttons[1]).toHaveAttribute('aria-current', 'true');
  });

  it('switches the status listed and shows the column of the status only under every status', async () => {
    posts([GRASSE]);
    const list = applications([ACTIVE]);
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPostApplications('', onUrlUpdate);
    const user = userEvent.setup();
    await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)');

    expect(screen.getAllByRole('tab').map(({ textContent }) => textContent)).toEqual([
      'Actives2',
      'Retirées1',
      'Closes0',
      'Toutes3',
    ]);
    expect(screen.queryByRole('columnheader', { name: 'Statut' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Toutes/ }));

    expect(await screen.findByRole('columnheader', { name: 'Statut' })).toBeInTheDocument();
    expect(list.mock.lastCall?.[0].query.status).toBeUndefined();
    expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get('statut')).toBe('ALL');
  });

  it('keeps the counts but not the rows of the status left while the new ones load', async () => {
    posts([GRASSE]);
    const list = applications([ACTIVE]);
    renderPostApplications();
    const user = userEvent.setup();
    await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)');

    list.mockReturnValue(new Promise(() => {}) as never);
    await user.click(screen.getByRole('tab', { name: /Retirées/ }));

    expect(screen.queryByText('GAUTHIER Isabelle (ép. ROBERT)')).not.toBeInTheDocument();
    expect(screen.queryByText('Aucune candidature retirée')).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Retirées/ })).toHaveTextContent('Retirées1');
  });

  it('drops the counts of the post left while those of the new one load', async () => {
    posts([GRASSE, AGEN]);
    const list = applications([ACTIVE]);
    renderPostApplications();
    const user = userEvent.setup();
    await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)');

    list.mockReturnValue(new Promise(() => {}) as never);
    await user.click(screen.getByRole('button', { name: /Cour d'appel d'Agen/ }));

    await waitFor(() => expect(screen.getByRole('tab', { name: 'Actives' })).toBeInTheDocument());
  });

  it('opens on the post named in the address', async () => {
    posts([NICE, GRASSE]);
    const list = applications([ACTIVE]);
    renderPostApplications('?poste=TJ++GRASSE');

    expect(await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Poste' })).toHaveValue(
      'Président - Tribunal judiciaire de Grasse',
    );
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ query: expect.objectContaining({ postId: 'TJ  GRASSE' }) }),
    );
  });

  it('names the only post of the appel without a field nor a list of posts', async () => {
    posts([GRASSE]);
    applications([ACTIVE]);
    renderPostApplications();

    expect(await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();
    expect(screen.getByText('Président - Tribunal judiciaire de Grasse')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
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
    renderPostApplications('?statut=ALL');
    const user = userEvent.setup();

    const inactive = (await screen.findByText('Retirée')).closest('[tabindex="0"]');
    // the tabs then the link to the magistrat come first
    await user.tab();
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
    renderPostApplications('?statut=ALL');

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
      expect.objectContaining({ path: { appelId: 'appel-1', applicationId: 'application-1' } }),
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
        expect.objectContaining({ path: { appelId: 'appel-1', applicationId: 'application-2' } }),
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

  it('lists the status of an application withdrawn since its link was copied', async () => {
    posts([GRASSE]);
    applications([ACTIVE]);
    foundApplication({ id: 'INACTIVE', label: 'Candidature retirée' });
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPostApplications('?candidature=application-1', onUrlUpdate);

    await waitFor(() => expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get('statut')).toBe('INACTIVE'));
    expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get('candidature')).toBe('application-1');
  });

  it('leaves the status of a linked application once another one is chosen', async () => {
    posts([GRASSE]);
    applications([ACTIVE]);
    foundApplication({ id: 'INACTIVE', label: 'Candidature retirée' });
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPostApplications('?statut=INACTIVE&candidature=application-1', onUrlUpdate);
    const user = userEvent.setup();
    await screen.findByText('Candidature retirée');

    // by keyboard: a click outside the panel would close it on its own
    act(() => screen.getByRole('tab', { name: /Retirées/ }).focus());
    await user.keyboard('{ArrowRight}');

    await waitFor(() => expect(screen.queryByText('Candidature retirée')).not.toBeInTheDocument());
    expect(screen.getByRole('tab', { name: /Closes/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('retries the applications of a status that could not be loaded', async () => {
    posts([GRASSE]);
    const list = applications([ACTIVE]);
    renderPostApplications();
    const user = userEvent.setup();
    await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)');

    list.mockRejectedValueOnce(new Error('down'));
    await user.click(screen.getByRole('tab', { name: /Toutes/ }));
    await user.click(await screen.findByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();
  });

  it.each(['?statut=ALL&candidature=application-1', '?statut=INACTIVE&candidature=application-1'])(
    'keeps the status of the address %s that lists the application',
    async (address) => {
      posts([GRASSE]);
      applications([ACTIVE]);
      foundApplication({ id: 'INACTIVE', label: 'Candidature retirée' });
      const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
      renderPostApplications(address, onUrlUpdate);

      expect(await screen.findByText('Candidature retirée')).toBeInTheDocument();
      expect(onUrlUpdate).not.toHaveBeenCalled();
    },
  );

  it('names no post in the address when a linked application is closed', async () => {
    posts([GRASSE, AGEN]);
    applications([ACTIVE]);
    foundApplication();
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPostApplications('?candidature=application-1', onUrlUpdate);
    const panel = await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' });

    await userEvent.click(within(panel).getByRole('button', { name: 'Fermer' }));

    await waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
    expect(onUrlUpdate.mock.lastCall?.[0].searchParams.toString()).toBe('');
  });

  it('names in the address the post of the application opened', async () => {
    posts([GRASSE, NICE]);
    applications([ACTIVE]);
    foundApplication();
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPostApplications('', onUrlUpdate);
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('button', { name: 'Voir la candidature de GAUTHIER Isabelle (ép. ROBERT)' }),
    );

    await waitFor(() => expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get('poste')).toBe('TJ  GRASSE'));
    expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get('candidature')).toBe('application-1');
  });

  it.each([
    { application: { withdrawnOn: { day: 9, month: 12, year: 2026 } }, shown: 'Retirée le 09/12/2026' },
    { application: { closedOn: { day: 5, month: 12, year: 2026 } }, shown: 'Close le 05/12/2026' },
  ])('shows "$shown" under the date of the application', async ({ application, shown }) => {
    posts([GRASSE]);
    applications([{ ...ACTIVE, ...application }]);
    renderPostApplications();

    expect(await screen.findByText(shown)).toBeInTheDocument();
  });

  it('closes the application once another status is chosen', async () => {
    posts([GRASSE]);
    applications([ACTIVE]);
    foundApplication();
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPostApplications('?candidature=application-1', onUrlUpdate);
    const user = userEvent.setup();
    await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' });

    // by keyboard: a click outside the panel would close it on its own
    act(() => screen.getByRole('tab', { name: /Actives/ }).focus());
    await user.keyboard('{ArrowRight}');

    await waitFor(() => expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get('statut')).toBe('INACTIVE'));
    expect(onUrlUpdate.mock.lastCall?.[0].searchParams.has('candidature')).toBe(false);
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

  it.each([
    { emptyLabel: 'Aucune candidature active', status: 'ACTIVE' },
    { emptyLabel: 'Aucune candidature retirée', status: 'INACTIVE' },
    { emptyLabel: 'Aucune candidature close', status: 'CLOSED' },
    { emptyLabel: 'Aucune candidature', status: 'ALL' },
  ])('says "$emptyLabel" for the status $status', async ({ emptyLabel, status }) => {
    posts([GRASSE]);
    applications([]);
    renderPostApplications(`?statut=${status}`);

    expect(await screen.findByText(emptyLabel)).toBeInTheDocument();
  });
});
