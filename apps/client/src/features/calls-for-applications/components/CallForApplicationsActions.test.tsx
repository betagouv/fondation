import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import { httpAssert } from '@/utils/http-exception';
import * as $api from '@api/sdk';
import type { CallForApplications } from '@queries/calls-for-applications.queries';

import { CallForApplicationsActions } from './CallForApplicationsActions';

const CALL: CallForApplications = {
  activeApplicationCount: 0,
  canChange: true,
  canChangeType: true,
  canDelete: true,
  canGenerateDocument: false,
  canListApplications: false,
  canPublish: false,
  changeNeedsConfirmation: false,
  comment: null,
  createdOn: { day: 20, month: 11, year: 2026 },
  deadline: null,
  deletionRefusal: null,
  document: null,
  documentMetadataRequired: false,
  guidelinesAdaptations: [],
  history: [],
  id: 'call-1',
  lastUpdate: null,
  publicationRefusal: null,
  published: null,
  publishedOn: null,
  guidelinesAdaptationCheckRequired: false,
  status: { id: 'UNPUBLISHED', label: 'Non publié' },
  targetJuridictions: [],
  targetJuridictionTypes: [
    { id: 'COUR_D_APPEL', label: "Premiers présidents de cour d'appel" },
    { id: 'TRIBUNAL_JUDICIAIRE', label: 'Présidents de tribunal judiciaire' },
  ],
  targetLabel: "Cours d'appel et tribunaux judiciaires",
  targetPositions: [],
  type: { id: 'GENERAL', label: 'Général' },
  typeChangeRefusal: null,
  typeInSentence: 'général',
};

const SIGNED: CallForApplications = {
  ...CALL,
  canDelete: false,
  canPublish: true,
  deadline: { day: 15, month: 1, year: 2027 },
  document: {
    editNeedsConfirmation: false,
    isGenerated: true,
    signedVersionOutdated: false,
    status: { id: 'SIGNED', label: 'Validé Pdt' },
    summary: "Document de l'appel signé",
    typeChangeDiscardsText: false,
  },
  deletionRefusal: 'Seul un administrateur peut supprimer un appel dont le document est validé ou signé',
  publicationRefusal: null,
  publishedOn: { day: 1, month: 12, year: 2026 },
};

const PUBLISHED: CallForApplications = {
  ...CALL,
  canChange: false,
  canDelete: false,
  deletionRefusal: 'Seul un administrateur peut supprimer un appel publié',
  published: { at: '2026-12-01T09:00:00.000Z', by: { id: 'user-2', name: 'Paul MARTIN' } },
  status: { id: 'PUBLISHED', label: 'Publié' },
};

function refused(validationError: string): unknown {
  try {
    httpAssert(new Response(JSON.stringify({ validationError }), { status: 409 }));
  } catch (error) {
    return error;
  }
}

function renderActions(call: CallForApplications, withText = false) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const tree = (shown: CallForApplications) => (
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={client}>
        <ToastProvider>
          <ConfirmModalProvider>
            <MemoryRouter>
              <CallForApplicationsActions call={shown} withText={withText} />
            </MemoryRouter>
          </ConfirmModalProvider>
        </ToastProvider>
      </QueryClientProvider>
    </IntlProvider>
  );

  const { rerender } = render(tree(call));
  return (changed: CallForApplications) => rerender(tree(changed));
}

describe('CallForApplicationsActions', () => {
  afterEach(() => vi.restoreAllMocks());

  it('offers only its history on a call the user may no longer change', () => {
    renderActions({ ...CALL, canChange: false, canDelete: false });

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

  it('tells before changing a published call that its document would be signed again', async () => {
    renderActions({
      ...PUBLISHED,
      canChange: true,
      changeNeedsConfirmation: true,
      document: {
        ...SIGNED.document!,
        editNeedsConfirmation: true,
        status: { id: 'PUBLISHED', label: 'Publié' },
      },
    });
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: "Modifier l'appel à candidatures" }));

    expect(
      await screen.findByText(
        "Si vous modifiez une information reprise dans son document, comme la date limite, celui-ci repassera en brouillon et devra être signé de nouveau. Sa version signée reste en ligne sur le site du CSM jusqu'à l'ajout de la nouvelle",
      ),
    ).toBeInTheDocument();
  });

  it('tells before changing a call published without a generated document that its signed version would be signed again', async () => {
    renderActions({
      ...PUBLISHED,
      canChange: true,
      changeNeedsConfirmation: true,
      document: {
        ...SIGNED.document!,
        editNeedsConfirmation: true,
        isGenerated: false,
        status: { id: 'PUBLISHED', label: 'Publié' },
      },
    });
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: "Modifier l'appel à candidatures" }));

    expect(
      await screen.findByText(
        "Si vous modifiez une information reprise dans sa version signée, comme la date limite, celle-ci devra être signée de nouveau. Elle reste en ligne sur le site du CSM jusqu'à l'ajout de la nouvelle",
      ),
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

  it('warns that a published call leaves the website of the CSM once deleted', async () => {
    renderActions({ ...CALL, changeNeedsConfirmation: true });
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: "Supprimer l'appel à candidatures" }));

    expect(
      await screen.findByText(
        (_, element) =>
          element?.tagName === 'P' &&
          element.textContent ===
            "L'appel à candidatures général créé le 20/11/2026 sera définitivement supprimé et retiré du site du CSM avec ses pièces jointes et sa version signée",
      ),
    ).toBeInTheDocument();
  });

  it.each([
    [
      'validated',
      {
        ...CALL,
        canDelete: false,
        deletionRefusal:
          'Seul un administrateur peut supprimer un appel dont le document est validé ou signé',
      },
    ],
    ['signed', SIGNED],
    ['published', PUBLISHED],
  ] as const)(
    'greys the deletion of a %s call in the table but leaves it out of its page',
    (_state, call) => {
      renderActions(call);
      expect(screen.getByRole('button', { name: "Supprimer l'appel à candidatures" })).toBeDisabled();
      expect(
        screen.getAllByRole('tooltip', { hidden: true }).map((tooltip) => tooltip.textContent),
      ).toContain(call.deletionRefusal);
      cleanup();

      renderActions(call, true);
      expect(screen.queryByRole('button', { name: 'Supprimer' })).not.toBeInTheDocument();
    },
  );

  it.each([
    ['offers', SIGNED, ['Publier']],
    ['does not offer', CALL, []],
  ] as const)(
    '%s the publication of a call depending on whether the president signed its document',
    (_offers, call, buttons) => {
      renderActions(call, true);

      expect(
        screen.queryAllByRole('button', { name: 'Publier' }).map((button) => button.textContent),
      ).toEqual(buttons);
    },
  );

  it('shows the dates to check then publishes the call once confirmed', async () => {
    const publish = vi
      .spyOn($api.callsForApplications, 'publishCallForApplications')
      .mockResolvedValue({ data: undefined } as never);
    renderActions(SIGNED, true);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Publier' }));
    const dialog = await screen.findByRole('dialog', { name: "Publier l'appel à candidatures ?" });
    expect(dialog).toHaveTextContent(
      'Date de publication : 01/12/2026 (les candidats le verront à partir de ce jour)',
    );
    expect(dialog).toHaveTextContent('Date limite : 15/01/2027');
    expect(publish).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Publier' }));

    expect(publish).toHaveBeenCalledWith(
      expect.objectContaining({
        body: { deadline: '2027-01-15', publishedOn: '2026-12-01' },
        path: { callId: 'call-1' },
      }),
    );
    expect(await screen.findByText("L'appel à candidatures a été publié")).toBeInTheDocument();
  });

  it('moves the focus to the history once the published call loses its button', async () => {
    vi.spyOn($api.callsForApplications, 'publishCallForApplications').mockResolvedValue({
      data: undefined,
    } as never);
    const rerender = renderActions(SIGNED, true);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Publier' }));
    const dialog = await screen.findByRole('dialog', { name: "Publier l'appel à candidatures ?" });
    await user.click(within(dialog).getByRole('button', { name: 'Publier' }));
    await screen.findByText("L'appel à candidatures a été publié");
    rerender({ ...SIGNED, canPublish: false });

    await waitFor(() => expect(screen.getByRole('button', { name: 'Historique' })).toHaveFocus());
  });

  it('moves the focus to the history once a call published meanwhile loses its button', async () => {
    vi.spyOn($api.callsForApplications, 'publishCallForApplications').mockRejectedValue(
      refused('Cet appel est déjà publié'),
    );
    const rerender = renderActions(SIGNED, true);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Publier' }));
    const dialog = await screen.findByRole('dialog', { name: "Publier l'appel à candidatures ?" });
    await user.click(within(dialog).getByRole('button', { name: 'Publier' }));
    await screen.findByText('Cet appel est déjà publié');
    rerender({ ...SIGNED, canPublish: false });

    await waitFor(() => expect(screen.getByRole('button', { name: 'Historique' })).toHaveFocus());
  });

  it('does not publish a call whose publication the user cancels', async () => {
    const publish = vi.spyOn($api.callsForApplications, 'publishCallForApplications');
    renderActions(SIGNED, true);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Publier' }));
    const dialog = await screen.findByRole('dialog', { name: "Publier l'appel à candidatures ?" });
    await user.click(within(dialog).getByRole('button', { name: 'Ne rien faire' }));

    expect(publish).not.toHaveBeenCalled();
  });

  it('tells why the publication was refused', async () => {
    vi.spyOn($api.callsForApplications, 'publishCallForApplications').mockRejectedValue(
      refused('Les dates de cet appel ont changé entre-temps. Vérifiez-les puis publiez à nouveau'),
    );
    renderActions(SIGNED, true);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Publier' }));
    const dialog = await screen.findByRole('dialog', { name: "Publier l'appel à candidatures ?" });
    await user.click(within(dialog).getByRole('button', { name: 'Publier' }));

    expect(
      await screen.findByText(
        'Les dates de cet appel ont changé entre-temps. Vérifiez-les puis publiez à nouveau',
      ),
    ).toBeInTheDocument();
  });
});
