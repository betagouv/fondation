import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { type UserEvent, userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import { httpAssert } from '@/utils/http-exception';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type { FoundPositionCommentDto, FoundPositionVacancyDto } from '@api/types';

import { type EditedPosition, PositionVacancySidePanel } from './PositionVacancySidePanel';

const VACANT = {
  detail: 'Depuis le 05/01/2026',
  hint: 'Détachement',
  id: 'VACANT',
  label: 'Vacant',
  reason: { id: 'OTHER', label: 'Autre motif' },
} as const;

const EDITED: EditedPosition = {
  alerts: [],
  commented: { magistratId: 'magistrat', positionId: 1 },
  courtLabel: null,
  id: 'magistrat',
  installationDate: null,
  magistrat: { id: 'magistrat', name: 'CARON Hélène', positionId: 1, title: 'Première présidente' },
  status: VACANT,
};

const WRITER = { id: 'agent', name: 'Sophie BERNARD' };

/** a court lists the magistrat who left it as long as their declared vacancy is kept */
const FORMER_HOLDER: EditedPosition = {
  ...EDITED,
  commented: { courtId: 'CA  AMIENS' },
  courtLabel: "Cour d'appel d'Amiens",
  id: 'CA  AMIENS',
};

const ANOTHER: EditedPosition = {
  ...EDITED,
  magistrat: { id: 'another', name: 'PETIT Paul', positionId: 1, title: 'Premier président' },
};

const COMMENT_GOES = 'Le commentaire sur ce magistrat sera aussi supprimé.';
const NAME_GOES =
  "Le nom de l'ancien titulaire ne sera plus affiché et la vacance ne pourra plus être déclarée.";

const LOLFI_STATUS = 'Le poste reprendra le statut déduit des données LOLFI.';

function Panel({ edited }: { edited: EditedPosition }) {
  const [isLeaveBlocked, setLeaveBlocked] = useState(false);

  return (
    <PositionVacancySidePanel
      edited={edited}
      isLeaveBlocked={isLeaveBlocked}
      onClose={() => {}}
      onLeaveBlockedChange={setLeaveBlocked}
      onNext={undefined}
      onPrevious={undefined}
    />
  );
}

function renderPanel(
  page: string,
  edited = EDITED,
  holderStatus: FoundPositionVacancyDto['holderStatus'] = edited === FORMER_HOLDER ? 'FORMER' : 'CURRENT',
  comment: string | null = null,
) {
  // as the API serves a member. The row carries no date so only the answer of the API can show it
  const isSg = page === ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES;
  const status = isSg ? VACANT : { ...VACANT, hint: null };
  const commentAnswer = {
    data: { comment, lastChange: null, maxLength: 50_000 } satisfies FoundPositionCommentDto,
  } as never;
  vi.spyOn($api.veilleDesPostes, 'findCourtComment').mockResolvedValue(commentAnswer);
  vi.spyOn($api.veilleDesPostes, 'findPositionComment').mockResolvedValue(commentAnswer);
  vi.spyOn($api.veilleDesPostes, 'findPositionVacancy').mockResolvedValue({
    data: {
      alerts: [],
      detailMaxLength: 200,
      holderStatus,
      reasons: [{ detailRequired: true, id: 'OTHER', label: 'Autre' }],
      startDateRange: { max: '2100-01-01', min: '1900-01-01' },
      status,
      vacancy: isSg
        ? {
            attachments: [
              {
                addedAt: '2026-01-05T09:00:00.000Z',
                addedBy: WRITER,
                id: 'file',
                name: 'arrete.pdf',
                size: 1_024,
              },
            ],
            reason: { id: 'OTHER', label: 'Autre' },
            reasonDetail: 'Détachement',
            startDate: { day: 5, month: 1, year: 2026 },
            updatedAt: '2026-01-05T09:00:00.000Z',
            updatedBy: WRITER,
          }
        : null,
    } satisfies FoundPositionVacancyDto,
  } as never);

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const panelOf = (position: EditedPosition) => (
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={client}>
        <ToastProvider>
          <ConfirmModalProvider>
            <MemoryRouter initialEntries={[page]}>
              <Panel edited={{ ...position, status: { ...status, detail: null } }} />
            </MemoryRouter>
          </ConfirmModalProvider>
        </ToastProvider>
      </QueryClientProvider>
    </IntlProvider>
  );
  const { rerender } = render(panelOf(edited));

  return {
    /** as when the tab gets the focus back */
    readAgain: () => act(() => client.invalidateQueries()),
    show: (position: EditedPosition) => rerender(panelOf(position)),
  };
}

/** a successor took the position, or its vacancy was withdrawn */
function answerNotFound() {
  vi.spyOn($api.veilleDesPostes, 'findPositionVacancy').mockImplementation((async () =>
    httpAssert(new Response(null, { status: 404 }))) as never);
}

async function askToWithdraw(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: 'Réinitialiser le statut' }));
  return screen.findByRole('dialog', { name: 'Réinitialiser le statut ?' });
}

async function confirmWithdrawal(user: UserEvent) {
  const confirmation = await askToWithdraw(user);
  await user.click(within(confirmation).getByRole('button', { name: 'Réinitialiser le statut' }));
}

async function withdrawVacancy(user: UserEvent) {
  vi.spyOn($api.veilleDesPostes, 'withdrawPositionVacancy').mockImplementation((async () =>
    answerNotFound()) as never);
  await confirmWithdrawal(user);
}

const EDITING_BUTTONS = [
  'Autre',
  'Ajouter des justificatifs',
  'Réinitialiser le statut',
  'Renommer arrete.pdf',
  'Supprimer arrete.pdf',
  'Précédent',
  'Suivant',
];

describe('PositionVacancySidePanel', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lets the secretariat edit the vacancy and its attachments', async () => {
    renderPanel(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES);
    await screen.findByTitle(/^Ouvrir arrete.pdf/);

    for (const name of EDITING_BUTTONS) expect(screen.getByRole('button', { name })).toBeInTheDocument();
    expect(screen.getByText(/^Ajoutée le .* par Sophie BERNARD$/)).toBeInTheDocument();
    expect(screen.getByText('Détachement')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Ce statut a été défini le/ })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Commentaire' })).toBeInTheDocument();
  });

  it('shows a member the reason and the date of a vacancy without any way to change them', async () => {
    renderPanel(ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES);

    expect(await screen.findByText('Depuis le 05/01/2026')).toBeInTheDocument();
    expect(screen.getByText('Autre motif')).toBeInTheDocument();
    for (const name of EDITING_BUTTONS)
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /^Ce statut a été défini/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Commentaire' })).not.toBeInTheDocument();
  });

  it('tells that a former holder left the position', async () => {
    renderPanel(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES, FORMER_HOLDER);

    expect(await screen.findByRole('heading', { name: 'CARON Hélène' })).toBeInTheDocument();
    expect(screen.getByText("N'occupe plus le poste")).toBeInTheDocument();
  });

  it.each<[string, EditedPosition, FoundPositionVacancyDto['holderStatus'], string | null, string[]]>([
    [
      'the status from LOLFI for a magistrat still in post',
      EDITED,
      'CURRENT',
      'Un commentaire',
      [LOLFI_STATUS],
    ],
    [
      'the status from LOLFI and that the name goes for the former head of a court',
      FORMER_HOLDER,
      'FORMER',
      'Un commentaire',
      [LOLFI_STATUS, NAME_GOES],
    ],
    [
      'that the name and the comment go for a former holder of the Cour de cassation',
      EDITED,
      'FORMER',
      'Un commentaire',
      [NAME_GOES, COMMENT_GOES],
    ],
    [
      'that the name goes for a former holder of the Cour de cassation without a comment',
      EDITED,
      'FORMER',
      null,
      [NAME_GOES],
    ],
  ])('announces before a reset %s', async (_, edited, holderStatus, comment, announced) => {
    renderPanel(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES, edited, holderStatus, comment);

    const confirmation = await askToWithdraw(userEvent.setup());

    expect(confirmation).toHaveTextContent('Le motif, la date et les justificatifs seront supprimés.');
    await waitFor(() =>
      expect(
        [LOLFI_STATUS, NAME_GOES, COMMENT_GOES].filter((text) => confirmation.textContent.includes(text)),
      ).toEqual(announced),
    );
  });

  it('shows the court as vacant once the vacancy of its former holder is withdrawn', async () => {
    const user = userEvent.setup();
    renderPanel(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES, FORMER_HOLDER);
    const comment = await screen.findByRole('heading', { name: 'Commentaire' });
    let hasAlerted = false;
    const observer = new MutationObserver(() => {
      hasAlerted ||= screen.queryByText("Ce magistrat n'occupe plus ce poste") !== null;
    });
    observer.observe(document.body, { childList: true, subtree: true });

    await withdrawVacancy(user);

    expect(await screen.findByRole('heading', { name: "Cour d'appel d'Amiens" })).toBeInTheDocument();
    expect(screen.getByText('Vacant')).toBeInTheDocument();
    expect(screen.queryByText('Autre motif')).not.toBeInTheDocument();
    observer.disconnect();
    expect(hasAlerted).toBe(false);
    // the same block rather than a new one: it keeps a comment being typed
    expect(screen.getByRole('heading', { name: 'Commentaire' })).toBe(comment);
  });

  it('announces the reset and keeps the focus in the panel once its button is gone', async () => {
    const user = userEvent.setup();
    renderPanel(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES, FORMER_HOLDER);

    await withdrawVacancy(user);

    const announcement = await screen.findByText('Le statut a été réinitialisé');
    expect(announcement.closest('[aria-live="polite"]')).toBeInTheDocument();
    const panel = await screen.findByRole('dialog', { name: "Cour d'appel d'Amiens" });
    await waitFor(() => expect(panel).toHaveFocus());
  });

  it('tells that a reset failed even once the panel moved to another magistrat', async () => {
    const user = userEvent.setup();
    const { show } = renderPanel(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES, FORMER_HOLDER);
    const answer = Promise.withResolvers<never>();
    vi.spyOn($api.veilleDesPostes, 'withdrawPositionVacancy').mockReturnValue(answer.promise);
    await confirmWithdrawal(user);

    show(ANOTHER);
    expect(await screen.findByRole('heading', { name: 'PETIT Paul' })).toBeInTheDocument();
    answer.reject(new Error('500'));

    expect(await screen.findByText("Le statut n'a pas pu être réinitialisé")).toBeInTheDocument();
  });

  it('shows the court as vacant again when the panel comes back to it', async () => {
    const user = userEvent.setup();
    const { show } = renderPanel(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES, FORMER_HOLDER);
    await withdrawVacancy(user);
    await screen.findByRole('heading', { name: "Cour d'appel d'Amiens" });

    show(ANOTHER);
    expect(await screen.findByRole('heading', { name: 'PETIT Paul' })).toBeInTheDocument();
    show(FORMER_HOLDER);

    expect(await screen.findByRole('heading', { name: "Cour d'appel d'Amiens" })).toBeInTheDocument();
  });

  it('tells that a former holder no longer holds the position once a successor took it', async () => {
    const { readAgain } = renderPanel(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES, FORMER_HOLDER);
    await screen.findByRole('button', { name: 'Réinitialiser le statut' });

    answerNotFound();
    await readAgain();

    expect(await screen.findByText("Ce magistrat n'occupe plus ce poste")).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'CARON Hélène' })).toBeInTheDocument();
    for (const name of ['Autre', 'Ajouter des justificatifs', 'Réinitialiser le statut'])
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  });

  it('keeps what is being typed once a successor took the position', async () => {
    const user = userEvent.setup();
    const { readAgain } = renderPanel(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES, FORMER_HOLDER);
    await user.clear(await screen.findByRole('textbox', { name: 'Précisez le motif' }));
    await user.tab();

    answerNotFound();
    await readAgain();

    expect(await screen.findByText("Ce magistrat n'occupe plus ce poste")).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Précisez le motif' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fermer' })).toBeDisabled();
  });

  it('lets the panel close once a waiting attachment can no longer be saved, a successor having taken the position', async () => {
    const user = userEvent.setup();
    const { readAgain } = renderPanel(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES, FORMER_HOLDER);
    vi.spyOn($api.veilleDesPostes, 'declarePositionVacancy').mockImplementation((async () =>
      httpAssert(new Response(null, { status: 404 }))) as never);
    const detail = await screen.findByRole('textbox', { name: 'Précisez le motif' });
    await user.clear(detail);
    await user.click(screen.getByRole('button', { name: 'Ajouter des justificatifs' }));
    const modal = await screen.findByRole('dialog', { name: 'Ajouter des justificatifs' });
    await user.upload(
      modal.querySelector<HTMLInputElement>('input[type="file"]')!,
      new File(['a'], 'décret.pdf', { type: 'application/pdf' }),
    );
    await user.click(within(modal).getByRole('button', { name: 'Ajouter' }));
    expect(await screen.findByRole('button', { name: 'Retirer décret.pdf' })).toBeInTheDocument();
    answerNotFound();
    await readAgain();

    await user.type(detail, 'Disponibilité');
    await user.tab();

    expect(await screen.findByText("Le statut n'a pas pu être enregistré")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Fermer' })).toBeEnabled());
    expect(screen.getByText("Ce magistrat n'occupe plus ce poste")).toBeInTheDocument();
  });
});
