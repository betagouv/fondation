import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import * as $api from '@api/sdk';
import type { CallForApplications } from '@queries/calls-for-applications.queries';

import { CallForApplicationsActions } from './CallForApplicationsActions';

const CALL: CallForApplications = {
  canChange: true,
  canDelete: true,
  canGenerateDocument: false,
  canListApplications: false,
  changeNeedsConfirmation: false,
  comment: null,
  createdOn: { day: 20, month: 11, year: 2026 },
  deadline: null,
  deletionRefusal: null,
  document: null,
  documentMetadataRequired: false,
  guidelinesAdaptations: [],
  guidelinesAdaptedPositions: [],
  history: [],
  id: 'call-1',
  lastUpdate: null,
  profiledPositions: [],
  publishedOn: null,
  guidelinesAdaptationCheckRequired: false,
  status: { id: 'UNPUBLISHED', label: 'Non publié' },
  targetCourts: [],
  targetLabel: "Cours d'appel et tribunaux judiciaires",
  targetPositions: [],
  type: { id: 'GENERAL', label: 'Général' },
  typeInSentence: 'général',
};

function renderActions(call: CallForApplications) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });

  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={client}>
        <ToastProvider>
          <ConfirmModalProvider>
            <MemoryRouter>
              <CallForApplicationsActions call={call} />
            </MemoryRouter>
          </ConfirmModalProvider>
        </ToastProvider>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

describe('CallForApplicationsActions', () => {
  afterEach(() => vi.restoreAllMocks());

  it('offers only its page and its history on a call the user may no longer change', () => {
    renderActions({ ...CALL, canChange: false, canDelete: false });

    expect(screen.getByRole('link', { name: "Voir le détail de l'appel à candidatures" })).toHaveAttribute(
      'href',
      '/secretariat-general/csm/appels-a-candidature/call-1',
    );
    expect(screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      "Voir l'historique de l'appel à candidatures",
    ]);
  });

  it('offers no deletion of a call the user may still change but no longer delete', () => {
    renderActions({ ...CALL, canDelete: false });

    expect(screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      "Voir l'historique de l'appel à candidatures",
      "Modifier l'appel à candidatures",
    ]);
  });

  it('asks for a confirmation before changing a published call', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockReturnValue(
      new Promise(() => {}) as never,
    );
    renderActions({ ...CALL, changeNeedsConfirmation: true });
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: "Modifier l'appel à candidatures" }));
    expect(
      await screen.findByRole('heading', { name: "Modifier l'appel à candidatures publié ?" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: "Modifier l'appel à candidatures" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Modifier' }));

    expect(
      await screen.findByRole('heading', { name: "Modifier l'appel à candidatures" }),
    ).toBeInTheDocument();
  });

  it('opens the form of an unpublished call right away', async () => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockReturnValue(
      new Promise(() => {}) as never,
    );
    renderActions(CALL);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: "Modifier l'appel à candidatures" }));

    expect(
      await screen.findByRole('heading', { name: "Modifier l'appel à candidatures" }),
    ).toBeInTheDocument();
  });

  it('names the call in the confirmation and deletes it once confirmed', async () => {
    const remove = vi
      .spyOn($api.callsForApplications, 'deleteCallForApplications')
      .mockResolvedValue({ data: undefined } as never);
    renderActions({
      ...CALL,
      type: { id: 'CCASS', label: 'Cour de cassation' },
      typeInSentence: 'de la Cour de cassation',
    });
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: "Supprimer l'appel à candidatures" }));
    expect(
      await screen.findByText(
        "L'appel à candidatures de la Cour de cassation créé le 20/11/2026 sera définitivement supprimé",
      ),
    ).toBeInTheDocument();
    expect(remove).not.toHaveBeenCalled();
    await user.click(await screen.findByRole('button', { name: 'Supprimer' }));

    expect(remove).toHaveBeenCalledWith(expect.objectContaining({ path: { callId: 'call-1' } }));
  });
});
