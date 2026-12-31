import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from 'nuqs/adapters/testing';
import { IntlProvider } from 'react-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { DataMemoryRouter } from '@/test-utils/DataMemoryRouter';
import * as $api from '@api/sdk';
import type {
  FoundCandidatureDto,
  ListedCandidaturesDto,
  ListedAppelACandidaturesPostesDto,
} from '@api/types';

import { PosteCandidatures } from './PosteCandidatures';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);

type Group = ListedAppelACandidaturesPostesDto['groups'][number];
type Poste = Group['postes'][number];
type Candidature = ListedCandidaturesDto['items'][number];

const GRASSE: Poste = {
  activeCandidatureCount: 2,
  hasCandidatures: true,
  id: 'TJ  GRASSE',
  label: 'Président - Tribunal judiciaire de Grasse',
  shortLabel: 'Tribunal judiciaire de Grasse',
};
const NICE: Poste = {
  activeCandidatureCount: 0,
  hasCandidatures: false,
  id: 'TJ  NICE',
  label: 'Président - Tribunal judiciaire de Nice',
  shortLabel: 'Tribunal judiciaire de Nice',
};

const ACTIVE: Candidature = {
  closedOn: null,
  comment: null,
  id: 'candidature-1',
  magistrat: { id: 'magistrat-1', lolfiId: '12345', name: 'GAUTHIER Isabelle (ép. ROBERT)' },
  magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
  modifiedOn: null,
  sgComment: { comment: null },
  status: { id: 'ACTIVE', label: 'Active' },
  submittedOn: { day: 2, month: 12, year: 2026 },
  withdrawnOn: null,
};

const AGEN: Poste = {
  activeCandidatureCount: 1,
  hasCandidatures: true,
  id: 'CA  AGEN',
  label: "Premier président - Cour d'appel d'Agen",
  shortLabel: "Cour d'appel d'Agen",
};
const BY_FONCTION: Group[] = [
  { id: 'PREMIER_PRESIDENT', label: "Premier président de cour d'appel", postes: [AGEN] },
  { id: 'PRESIDENT', label: 'Président de tribunal', postes: [GRASSE, NICE] },
];
const STATUSES: ListedCandidaturesDto['statuses'] = [
  { count: 2, id: 'ACTIVE' },
  { count: 1, id: 'INACTIVE' },
  { count: 0, id: 'CLOSED' },
];

function onlyGroup(postes: Poste[]): Group[] {
  return [{ id: 'ALL', label: 'Poste', postes }];
}

function groups(items: Group[]) {
  return vi
    .spyOn($api.appelsACandidatures, 'listAppelACandidaturesPostes')
    .mockResolvedValue({ data: { groups: items } satisfies ListedAppelACandidaturesPostesDto } as never);
}

function postes(items: Poste[]) {
  return groups(onlyGroup(items));
}

function candidatures(items: Candidature[]) {
  return vi.spyOn($api.appelsACandidatures, 'listCandidatures').mockResolvedValue({
    data: {
      currentPageIndex: 1,
      items,
      statuses: STATUSES,
      totalCount: items.length,
    } satisfies ListedCandidaturesDto,
  } as never);
}

function foundCandidature(status: FoundCandidatureDto['status'] = ACTIVE.status) {
  return vi.spyOn($api.appelsACandidatures, 'findCandidature').mockResolvedValue({
    data: {
      appel: { deadline: null, id: 'appel-1', label: 'Appel à candidatures général', publishedOn: null },
      attachment: null,
      closedOn: null,
      comment: null,
      contact: { email: 'isabelle.gauthier@example.fr', phone: '06 12 34 56 78' },
      magistrat: { currentPoste: null, grade: null, name: 'GAUTHIER Isabelle (ép. ROBERT)' },
      magistratStatus: ACTIVE.magistratStatus,
      modifiedOn: null,
      priorProfession: null,
      relatedMagistrats: [],
      sgComment: { comment: null, lastChange: null, maxLength: 500 },
      spouse: null,
      status,
      submittedOn: ACTIVE.submittedOn,
      targetPoste: null,
      withdrawnOn: null,
    } satisfies FoundCandidatureDto,
  } as never);
}

function renderPosteCandidatures(searchParams = '', onUrlUpdate?: OnUrlUpdateFunction) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={client}>
        <NuqsTestingAdapter hasMemory onUrlUpdate={onUrlUpdate} searchParams={searchParams}>
          <DataMemoryRouter initialEntries={['/secretariat-general/csm/appels-a-candidature/appel-1']}>
            <ConfirmModalProvider>
              <PosteCandidatures appelId="appel-1" />
            </ConfirmModalProvider>
          </DataMemoryRouter>
        </NuqsTestingAdapter>
      </QueryClientProvider>
    </IntlProvider>,
  );
  return client;
}

describe('PosteCandidatures', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lists the candidatures of the poste chosen in the field', async () => {
    groups(BY_FONCTION);
    const list = candidatures([ACTIVE]);
    renderPosteCandidatures();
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
          query: expect.objectContaining({ posteId: 'TJ  GRASSE', status: 'ACTIVE' }),
        }),
      ),
    );
  });

  it('keeps the postes and the candidatures loaded when a refresh of the postes fails', async () => {
    const load = postes([NICE, GRASSE]);
    candidatures([ACTIVE]);
    const client = renderPosteCandidatures('?poste=TJ++GRASSE');
    expect(await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();

    load.mockRejectedValue(new Error('refresh failed'));
    await act(() => client.refetchQueries());

    expect(screen.getByRole('combobox', { name: 'Poste' })).toHaveValue(
      'Président - Tribunal judiciaire de Grasse',
    );
    expect(screen.getByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();
    expect(screen.queryByText(/n'ont pas pu être chargés/)).not.toBeInTheDocument();
  });

  it('retries the postes of the appel that could not be loaded', async () => {
    const load = vi
      .spyOn($api.appelsACandidatures, 'listAppelACandidaturesPostes')
      .mockRejectedValueOnce(new Error('down'));
    const list = candidatures([ACTIVE]);
    renderPosteCandidatures('?poste=TJ++GRASSE');
    const user = userEvent.setup();

    expect(await screen.findByText("Les postes de l'appel n'ont pas pu être chargés")).toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();

    load.mockResolvedValue({ data: { groups: onlyGroup([NICE, GRASSE]) } } as never);
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();
  });

  it('says the appel targets no poste', async () => {
    groups([]);
    const list = candidatures([]);
    renderPosteCandidatures();

    expect(await screen.findByText("L'appel ne vise aucun poste")).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();
  });

  it('keeps the search when the label of a group is clicked', async () => {
    groups(BY_FONCTION);
    candidatures([ACTIVE]);
    renderPosteCandidatures();
    const user = userEvent.setup();
    const field = await screen.findByRole('combobox', { name: 'Poste' });

    await user.clear(field);
    await user.type(field, 'tribunal');
    await user.click(await screen.findByText('Président de tribunal', { ignore: 'h3' }));

    expect(field).toHaveValue('tribunal');
  });

  it('keeps the poste chosen when the text of the field is erased', async () => {
    postes([NICE, GRASSE]);
    candidatures([ACTIVE]);
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPosteCandidatures('?poste=TJ++GRASSE', onUrlUpdate);
    const user = userEvent.setup();
    const field = await screen.findByRole('combobox', { name: 'Poste' });

    await user.clear(field);
    await user.tab();

    await waitFor(() => expect(field).toHaveValue('Président - Tribunal judiciaire de Grasse'));
    expect(screen.getByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();
    expect(onUrlUpdate).not.toHaveBeenCalled();
  });

  it.each([
    { given: 'the first poste that received a candidature', items: [NICE, GRASSE], opened: 'TJ  GRASSE' },
    {
      given: 'the first poste of an appel that received none',
      items: [NICE, { ...NICE, id: 'TJ  AUCH' }],
      opened: 'TJ  NICE',
    },
  ])('opens on $given', async ({ items, opened }) => {
    postes(items);
    const list = candidatures([]);
    renderPosteCandidatures();

    await waitFor(() =>
      expect(list).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ query: expect.objectContaining({ posteId: opened }) }),
      ),
    );
  });

  it('keeps the poste it opened on when a refresh puts another one first', async () => {
    const load = postes([GRASSE, AGEN]);
    candidatures([ACTIVE]);
    const client = renderPosteCandidatures();
    const field = await screen.findByRole('combobox', { name: 'Poste' });

    load.mockResolvedValue({ data: { groups: onlyGroup([AGEN, GRASSE]) } } as never);
    await act(() => client.refetchQueries());

    expect(field).toHaveValue('Président - Tribunal judiciaire de Grasse');
  });

  it('lists beside the table only the postes that received candidatures under their fonction', async () => {
    groups(BY_FONCTION);
    const list = candidatures([ACTIVE]);
    renderPosteCandidatures();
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
        expect.objectContaining({ query: expect.objectContaining({ posteId: 'TJ  GRASSE' }) }),
      ),
    );
    expect(buttons[1]).toHaveAttribute('aria-current', 'true');
  });

  it('switches the status listed and shows the column of the status only under every status', async () => {
    postes([GRASSE]);
    const list = candidatures([ACTIVE]);
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPosteCandidatures('', onUrlUpdate);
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
    postes([GRASSE]);
    const list = candidatures([ACTIVE]);
    renderPosteCandidatures();
    const user = userEvent.setup();
    await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)');

    list.mockReturnValue(new Promise(() => {}) as never);
    await user.click(screen.getByRole('tab', { name: /Retirées/ }));

    expect(screen.queryByText('GAUTHIER Isabelle (ép. ROBERT)')).not.toBeInTheDocument();
    expect(screen.queryByText('Aucune candidature retirée')).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Retirées/ })).toHaveTextContent('Retirées1');
  });

  it('drops the counts of the poste left while those of the new one load', async () => {
    postes([GRASSE, AGEN]);
    const list = candidatures([ACTIVE]);
    renderPosteCandidatures();
    const user = userEvent.setup();
    await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)');

    list.mockReturnValue(new Promise(() => {}) as never);
    await user.click(screen.getByRole('button', { name: /Cour d'appel d'Agen/ }));

    await waitFor(() => expect(screen.getByRole('tab', { name: 'Actives' })).toBeInTheDocument());
  });

  it('opens on the poste named in the address', async () => {
    postes([NICE, GRASSE]);
    const list = candidatures([ACTIVE]);
    renderPosteCandidatures('?poste=TJ++GRASSE');

    expect(await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Poste' })).toHaveValue(
      'Président - Tribunal judiciaire de Grasse',
    );
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ query: expect.objectContaining({ posteId: 'TJ  GRASSE' }) }),
    );
  });

  it('names the only poste of the appel without a field nor a list of postes', async () => {
    postes([GRASSE]);
    candidatures([ACTIVE]);
    renderPosteCandidatures();

    expect(await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();
    expect(screen.getByText('Président - Tribunal judiciaire de Grasse')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('gives the day of the withdrawal of an inactive candidature, reachable by keyboard', async () => {
    postes([GRASSE]);
    candidatures([
      {
        ...ACTIVE,
        status: { id: 'INACTIVE', label: 'Retirée' },
        withdrawnOn: { day: 3, month: 12, year: 2026 },
      },
    ]);
    renderPosteCandidatures('?statut=ALL');
    const user = userEvent.setup();

    const inactive = (await screen.findByText('Retirée')).closest('[tabindex="0"]');
    await user.tab();
    await user.tab();
    await user.tab();

    expect(inactive).toHaveFocus();
    expect(inactive).toHaveAccessibleDescription('Candidature retirée le 03/12/2026');
  });

  it('sets a closed candidature apart from a withdrawn one and gives the day it was closed', async () => {
    postes([GRASSE]);
    candidatures([
      {
        ...ACTIVE,
        closedOn: { day: 5, month: 12, year: 2026 },
        status: { id: 'CLOSED', label: 'Close' },
      },
      {
        ...ACTIVE,
        id: 'candidature-2',
        magistrat: { id: 'magistrat-2', lolfiId: '67890', name: 'MARTIN Paul' },
        status: { id: 'INACTIVE', label: 'Retirée' },
        withdrawnOn: { day: 3, month: 12, year: 2026 },
      },
    ]);
    renderPosteCandidatures('?statut=ALL');

    const closed = await screen.findByText('Close');
    expect(closed).toHaveClass('fr-badge--purple-glycine');
    expect(screen.getByText('Retirée')).not.toHaveClass('fr-badge--purple-glycine');
    expect(closed.closest('[tabindex="0"]')).toHaveAccessibleDescription(
      'Candidature close le 05/12/2026 par la nomination du magistrat',
    );
  });

  it('marks only the candidatures whose magistrat status is unverified', async () => {
    postes([GRASSE]);
    candidatures([
      ACTIVE,
      {
        ...ACTIVE,
        id: 'candidature-2',
        magistrat: { id: 'magistrat-2', lolfiId: '67890', name: 'MARTIN Paul' },
        magistratStatus: { id: 'UNVERIFIED', label: 'Statut non vérifié' },
      },
    ]);
    renderPosteCandidatures();

    const unverified = (await screen.findByText('MARTIN Paul')).closest('[role="row"]');
    expect(unverified).toHaveTextContent('Statut non vérifié');
    expect(screen.getByText('GAUTHIER Isabelle (ép. ROBERT)').closest('[role="row"]')).not.toHaveTextContent(
      /Statut/,
    );
  });

  it('links each applicant to the page of the magistrat', async () => {
    postes([GRASSE]);
    candidatures([ACTIVE]);
    renderPosteCandidatures();

    expect(await screen.findByRole('link', { name: 'GAUTHIER Isabelle (ép. ROBERT)' })).toHaveAttribute(
      'href',
      '/secretariat-general/magistrats/magistrat-1',
    );
  });

  it('writes the day of the last change of a candidature under its deposit', async () => {
    postes([GRASSE]);
    candidatures([{ ...ACTIVE, modifiedOn: { day: 4, month: 12, year: 2026 } }]);
    renderPosteCandidatures();

    expect((await screen.findByText('02/12/2026')).closest('[role="cell"]')).toHaveTextContent(
      '02/12/2026Modifiée le 04/12/2026',
    );
  });

  it('opens a candidature in a panel named in the address', async () => {
    postes([GRASSE]);
    candidatures([ACTIVE]);
    const find = foundCandidature();
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPosteCandidatures('', onUrlUpdate);
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('button', { name: 'Voir la candidature de GAUTHIER Isabelle (ép. ROBERT)' }),
    );

    expect(await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' })).toBeInTheDocument();
    expect(find).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ path: { appelId: 'appel-1', candidatureId: 'candidature-1' } }),
    );
    expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get('candidature')).toBe('candidature-1');
  });

  it('moves to the next candidature beside the table and gives the focus to it once closed', async () => {
    const martin = {
      ...ACTIVE,
      id: 'candidature-2',
      magistrat: { ...ACTIVE.magistrat, name: 'MARTIN Paul' },
    };
    postes([GRASSE]);
    candidatures([ACTIVE, martin]);
    const find = foundCandidature();
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPosteCandidatures('', onUrlUpdate);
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

    expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get('candidature')).toBe('candidature-2');
    await waitFor(() =>
      expect(find).toHaveBeenLastCalledWith(
        expect.objectContaining({ path: { appelId: 'appel-1', candidatureId: 'candidature-2' } }),
      ),
    );
    expect(within(panel).getByRole('button', { name: 'Suivant' })).toBeDisabled();

    await user.click(within(panel).getByRole('button', { name: 'Fermer' }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Voir la candidature de MARTIN Paul' })).toHaveFocus(),
    );
  });

  it('opens again the candidature named in the address', async () => {
    postes([NICE, GRASSE]);
    candidatures([ACTIVE]);
    foundCandidature();
    renderPosteCandidatures('?poste=TJ++GRASSE&candidature=candidature-1');

    expect(await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' })).toBeInTheDocument();
  });

  it('lists the status of a candidature withdrawn since its link was copied', async () => {
    postes([GRASSE]);
    candidatures([ACTIVE]);
    foundCandidature({ id: 'INACTIVE', label: 'Candidature retirée' });
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPosteCandidatures('?candidature=candidature-1', onUrlUpdate);

    await waitFor(() => expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get('statut')).toBe('INACTIVE'));
    expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get('candidature')).toBe('candidature-1');
  });

  it('leaves the status of a linked candidature once another one is chosen', async () => {
    postes([GRASSE]);
    candidatures([ACTIVE]);
    foundCandidature({ id: 'INACTIVE', label: 'Candidature retirée' });
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPosteCandidatures('?statut=INACTIVE&candidature=candidature-1', onUrlUpdate);
    const user = userEvent.setup();
    await screen.findByText('Candidature retirée');

    // by keyboard: a click outside the panel would close it on its own
    act(() => screen.getByRole('tab', { name: /Retirées/ }).focus());
    await user.keyboard('{ArrowRight}');

    await waitFor(() => expect(screen.queryByText('Candidature retirée')).not.toBeInTheDocument());
    expect(screen.getByRole('tab', { name: /Closes/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('retries the candidatures of a status that could not be loaded', async () => {
    postes([GRASSE]);
    const list = candidatures([ACTIVE]);
    renderPosteCandidatures();
    const user = userEvent.setup();
    await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)');

    list.mockRejectedValueOnce(new Error('down'));
    await user.click(screen.getByRole('tab', { name: /Toutes/ }));
    await user.click(await screen.findByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByText('GAUTHIER Isabelle (ép. ROBERT)')).toBeInTheDocument();
  });

  it.each(['?statut=ALL&candidature=candidature-1', '?statut=INACTIVE&candidature=candidature-1'])(
    'keeps the status of the address %s that lists the candidature',
    async (address) => {
      postes([GRASSE]);
      candidatures([ACTIVE]);
      foundCandidature({ id: 'INACTIVE', label: 'Candidature retirée' });
      const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
      renderPosteCandidatures(address, onUrlUpdate);

      expect(await screen.findByText('Candidature retirée')).toBeInTheDocument();
      expect(onUrlUpdate).not.toHaveBeenCalled();
    },
  );

  it('names no poste in the address when a linked candidature is closed', async () => {
    postes([GRASSE, AGEN]);
    candidatures([ACTIVE]);
    foundCandidature();
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPosteCandidatures('?candidature=candidature-1', onUrlUpdate);
    const panel = await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' });

    await userEvent.click(within(panel).getByRole('button', { name: 'Fermer' }));

    await waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
    expect(onUrlUpdate.mock.lastCall?.[0].searchParams.toString()).toBe('');
  });

  it('names in the address the poste of the candidature opened', async () => {
    postes([GRASSE, NICE]);
    candidatures([ACTIVE]);
    foundCandidature();
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPosteCandidatures('', onUrlUpdate);
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('button', { name: 'Voir la candidature de GAUTHIER Isabelle (ép. ROBERT)' }),
    );

    await waitFor(() => expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get('poste')).toBe('TJ  GRASSE'));
    expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get('candidature')).toBe('candidature-1');
  });

  it.each([
    { candidature: { withdrawnOn: { day: 9, month: 12, year: 2026 } }, shown: 'Retirée le 09/12/2026' },
    { candidature: { closedOn: { day: 5, month: 12, year: 2026 } }, shown: 'Close le 05/12/2026' },
  ])('shows "$shown" under the date of the candidature', async ({ candidature, shown }) => {
    postes([GRASSE]);
    candidatures([{ ...ACTIVE, ...candidature }]);
    renderPosteCandidatures();

    expect(await screen.findByText(shown)).toBeInTheDocument();
  });

  it('closes the candidature once another status is chosen', async () => {
    postes([GRASSE]);
    candidatures([ACTIVE]);
    foundCandidature();
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPosteCandidatures('?candidature=candidature-1', onUrlUpdate);
    const user = userEvent.setup();
    await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' });

    // by keyboard: a click outside the panel would close it on its own
    act(() => screen.getByRole('tab', { name: /Actives/ }).focus());
    await user.keyboard('{ArrowRight}');

    await waitFor(() => expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get('statut')).toBe('INACTIVE'));
    expect(onUrlUpdate.mock.lastCall?.[0].searchParams.has('candidature')).toBe(false);
  });

  it('closes the candidature once another poste is chosen', async () => {
    postes([NICE, GRASSE]);
    candidatures([ACTIVE]);
    foundCandidature();
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPosteCandidatures('?poste=TJ++GRASSE&candidature=candidature-1', onUrlUpdate);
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

  it('keeps the status, the poste and the candidature while a comment is typed and not saved', async () => {
    postes([NICE, GRASSE]);
    candidatures([{ ...ACTIVE, id: 'candidature-0' }, ACTIVE, { ...ACTIVE, id: 'candidature-2' }]);
    foundCandidature();
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderPosteCandidatures('?poste=TJ++GRASSE&candidature=candidature-1', onUrlUpdate);
    const user = userEvent.setup();
    const field = await screen.findByRole('textbox', { name: /^Commentaire du secrétariat général/ });
    const previous = screen.getByRole('button', { name: 'Précédent' });
    const next = screen.getByRole('button', { name: 'Suivant' });
    expect(previous).toBeEnabled();
    expect(next).toBeEnabled();
    await user.type(field, 'À vérifier');
    expect(previous).toBeDisabled();
    expect(next).toBeDisabled();

    act(() => screen.getByRole('tab', { name: /Actives/ }).focus());
    await user.keyboard('{ArrowRight}');
    act(() => screen.getByRole('combobox', { name: 'Poste' }).focus());
    await user.keyboard('{Control>}a{/Control}Nice');
    await screen.findByRole('option', { name: /Tribunal judiciaire de Nice/ });
    await user.keyboard('{ArrowDown}{Enter}');

    expect(onUrlUpdate).not.toHaveBeenCalled();
    expect(field).toHaveValue('À vérifier');
    expect(screen.getByText(/^Modifications non enregistrées/)).toBeInTheDocument();
  });

  it.each([
    { comment: null, labels: [], sgComment: null },
    { comment: 'Mobile', labels: ['Commentaire du magistrat : Mobile'], sgComment: null },
    { comment: null, labels: ['Commentaire du secrétariat général : À vérifier'], sgComment: 'À vérifier' },
    {
      comment: 'Mobile',
      labels: ['Commentaire du secrétariat général : À vérifier', 'Commentaire du magistrat : Mobile'],
      sgComment: 'À vérifier',
    },
  ])('tells beside the name whose comments the candidature has: $labels', async (found) => {
    postes([GRASSE]);
    candidatures([{ ...ACTIVE, comment: found.comment, sgComment: { comment: found.sgComment } }]);
    renderPosteCandidatures();
    await screen.findByRole('link', { name: 'GAUTHIER Isabelle (ép. ROBERT)' });

    const icon = screen.queryByRole('img', { name: 'Commentaire' });
    expect(!!icon).toBe(found.labels.length > 0);
    if (icon) await userEvent.hover(icon);

    for (const label of found.labels) {
      expect(
        (await screen.findAllByText((_, element) => element?.textContent === label)).length,
      ).toBeGreaterThan(0);
    }
  });

  it('shows the comment of the secretariat general in the table once it is saved in the panel', async () => {
    postes([GRASSE]);
    const list = candidatures([ACTIVE]);
    foundCandidature();
    const write = vi
      .spyOn($api.appelsACandidatures, 'writeCandidatureSgComment')
      .mockImplementation((async () => {
        list.mockRestore();
        candidatures([{ ...ACTIVE, sgComment: { comment: 'À vérifier' } }]);
        return {};
      }) as never);
    renderPosteCandidatures('?candidature=candidature-1');
    const user = userEvent.setup();
    const field = await screen.findByRole('textbox', { name: /^Commentaire du secrétariat général/ });
    expect(
      within(screen.getByRole('table')).queryByRole('img', { name: 'Commentaire' }),
    ).not.toBeInTheDocument();

    await user.type(field, 'À vérifier');
    await user.click(screen.getByRole('button', { name: 'Valider' }));

    expect(
      await within(screen.getByRole('table')).findByRole('img', { name: 'Commentaire' }),
    ).toBeInTheDocument();
    expect(write).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        body: { comment: 'À vérifier' },
        path: { appelId: 'appel-1', candidatureId: 'candidature-1' },
      }),
    );
  });

  it.each([
    { emptyLabel: 'Aucune candidature active', status: 'ACTIVE' },
    { emptyLabel: 'Aucune candidature retirée', status: 'INACTIVE' },
    { emptyLabel: 'Aucune candidature close', status: 'CLOSED' },
    { emptyLabel: 'Aucune candidature', status: 'ALL' },
  ])('says "$emptyLabel" for the status $status', async ({ emptyLabel, status }) => {
    postes([GRASSE]);
    candidatures([]);
    renderPosteCandidatures(`?statut=${status}`);

    expect(await screen.findByText(emptyLabel)).toBeInTheDocument();
  });
});
