import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { type UserEvent, userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useEditedPosition } from '../hooks/useEditedPosition';
import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import { failureWith } from '@/test-utils/http-failure';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type { FoundPositionCommentDto, FoundPositionVacancyDto } from '@api/types';

import {
  type EditedPosition,
  POSITION_VACANCY_SIDE_PANEL_ID,
  PositionVacancySidePanel,
} from './PositionVacancySidePanel';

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

const SUCCESSOR: EditedPosition = {
  ...FORMER_HOLDER,
  magistrat: { id: 'successor', name: 'PETIT Paul', positionId: 2, title: 'Premier président' },
};

const ANOTHER: EditedPosition = {
  ...FORMER_HOLDER,
  commented: { courtId: 'CA  DIJON' },
  courtLabel: "Cour d'appel de Dijon",
  id: 'CA  DIJON',
  magistrat: { id: 'another', name: 'ROUX Marie', positionId: 3, title: 'Première présidente' },
};

const COMMENT_GOES = 'Le commentaire sur ce magistrat sera aussi supprimé.';
const NAME_GOES =
  "Le nom de l'ancien titulaire ne sera plus affiché et la vacance ne pourra plus être déclarée.";

const LOLFI_STATUS = 'Le poste reprendra le statut déduit des données LOLFI.';

const positionOf = (row: EditedPosition) => row;
const noop = () => {};

/** the panel beside its table, whose rows change once LOLFI is imported again */
function Table({ rows }: { rows: EditedPosition[] }) {
  const editing = useEditedPosition(rows, positionOf, noop);

  return (
    <>
      {rows.map((row) => (
        <button
          aria-controls={POSITION_VACANCY_SIDE_PANEL_ID}
          key={row.id}
          onClick={() => editing.open(row)}
          type="button"
        >
          Ouvrir {row.courtLabel}
        </button>
      ))}
      <PositionVacancySidePanel
        edited={editing.edited}
        isLeaveBlocked={editing.isLeaveBlocked}
        onClose={editing.close}
        onLeaveBlockedChange={editing.setLeaveBlocked}
        onNext={editing.next}
        onPrevious={editing.previous}
      />
    </>
  );
}

function openFirstRow() {
  fireEvent.click(screen.getAllByRole('button', { name: /^Ouvrir/ })[0]!);
}

function renderPanel({
  comment = null,
  page = ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES,
  rows = [EDITED],
  withdrawalEffect = rows[0] === FORMER_HOLDER ? 'COURT_VACATED' : 'STATUS_RECOMPUTED',
}: {
  /** an error when it cannot be read */
  comment?: Error | string | null;
  page?: string;
  rows?: [EditedPosition, ...EditedPosition[]];
  withdrawalEffect?: FoundPositionVacancyDto['withdrawalEffect'];
} = {}) {
  // as the API serves a member. The row carries no date so only the answer of the API can show it
  const isSg = page === ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES;
  const status = isSg ? VACANT : { ...VACANT, hint: null };
  const answerComment = (async () => {
    if (comment instanceof Error) throw comment;
    return { data: { comment, lastChange: null, maxLength: 50_000 } satisfies FoundPositionCommentDto };
  }) as never;
  vi.spyOn($api.veilleDesPostes, 'findCourtComment').mockImplementation(answerComment);
  vi.spyOn($api.veilleDesPostes, 'findPositionComment').mockImplementation(answerComment);
  // a new answer at each call: the panel tells the vacancy it withdrew from the one of another position
  vi.spyOn($api.veilleDesPostes, 'findPositionVacancy').mockImplementation((async () => ({
    data: {
      alerts: [],
      detailMaxLength: 200,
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
      withdrawalEffect,
    } satisfies FoundPositionVacancyDto,
  })) as never);

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tableOf = (shown: EditedPosition[]) => (
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={client}>
        <ToastProvider>
          <ConfirmModalProvider>
            <MemoryRouter initialEntries={[page]}>
              <Table rows={shown.map((row) => ({ ...row, status: { ...status, detail: null } }))} />
            </MemoryRouter>
          </ConfirmModalProvider>
        </ToastProvider>
      </QueryClientProvider>
    </IntlProvider>
  );
  const { rerender } = render(tableOf(rows));
  openFirstRow();

  return {
    changeRows: (changed: EditedPosition[]) => rerender(tableOf(changed)),
    /** as when the tab gets the focus back */
    readAgain: () => act(() => client.invalidateQueries()),
  };
}

/** a successor took the position, or its vacancy was withdrawn */
function answerNotFound() {
  vi.spyOn($api.veilleDesPostes, 'findPositionVacancy').mockRejectedValue(failureWith(404));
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
    renderPanel();
    await screen.findByTitle(/^Ouvrir arrete.pdf/);

    for (const name of EDITING_BUTTONS) expect(screen.getByRole('button', { name })).toBeInTheDocument();
    expect(screen.getByText(/^Ajoutée le .* par Sophie BERNARD$/)).toBeInTheDocument();
    expect(screen.getByText('Détachement')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Ce statut a été défini le/ })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Commentaire' })).toBeInTheDocument();
  });

  it('shows a member the reason and the date of a vacancy without any way to change them', async () => {
    renderPanel({ page: ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES });

    expect(await screen.findByText('Depuis le 05/01/2026')).toBeInTheDocument();
    expect(screen.getByText('Autre motif')).toBeInTheDocument();
    for (const name of EDITING_BUTTONS)
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /^Ce statut a été défini/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Commentaire' })).not.toBeInTheDocument();
  });

  it('tells that a former holder left the position', async () => {
    renderPanel({ rows: [FORMER_HOLDER] });

    expect(await screen.findByRole('heading', { name: 'CARON Hélène' })).toBeInTheDocument();
    expect(screen.getByText("N'occupe plus le poste")).toBeInTheDocument();
  });

  it.each<[string, EditedPosition, FoundPositionVacancyDto['withdrawalEffect'], string | null, string[]]>([
    [
      'the status from LOLFI for a magistrat still in post',
      EDITED,
      'STATUS_RECOMPUTED',
      'Un commentaire',
      [LOLFI_STATUS],
    ],
    [
      'the status from LOLFI and that the name goes for the former head of a court',
      FORMER_HOLDER,
      'COURT_VACATED',
      'Un commentaire',
      [LOLFI_STATUS, NAME_GOES],
    ],
    [
      'that the name and the comment go for a former holder of the Cour de cassation',
      EDITED,
      'HOLDER_REMOVED',
      'Un commentaire',
      [NAME_GOES, COMMENT_GOES],
    ],
    [
      'that the name goes for a former holder of the Cour de cassation without a comment',
      EDITED,
      'HOLDER_REMOVED',
      null,
      [NAME_GOES],
    ],
  ])('announces before a reset %s', async (_, edited, withdrawalEffect, comment, announced) => {
    renderPanel({ comment, rows: [edited], withdrawalEffect });

    const confirmation = await askToWithdraw(userEvent.setup());

    expect(confirmation).toHaveTextContent('Le motif, la date et les justificatifs seront supprimés.');
    await waitFor(() =>
      expect(
        [LOLFI_STATUS, NAME_GOES, COMMENT_GOES].filter((text) => confirmation.textContent.includes(text)),
      ).toEqual(announced),
    );
  });

  it('announces that the comment goes for a former holder of the Cour de cassation when it could not be read', async () => {
    renderPanel({ comment: new Error('500'), withdrawalEffect: 'HOLDER_REMOVED' });
    await screen.findByText("Le commentaire n'a pas pu être chargé");

    expect(await askToWithdraw(userEvent.setup())).toHaveTextContent(COMMENT_GOES);
  });

  it('announces that a comment typed but not validated goes for a former holder of the Cour de cassation', async () => {
    const user = userEvent.setup();
    renderPanel({ withdrawalEffect: 'HOLDER_REMOVED' });
    await user.type(await screen.findByRole('textbox', { name: 'Commentaire' }), 'Pot de départ');

    expect(await askToWithdraw(user)).toHaveTextContent(COMMENT_GOES);
  });

  it('shows the court as vacant once the vacancy of its former holder is withdrawn', async () => {
    const user = userEvent.setup();
    renderPanel({ rows: [FORMER_HOLDER] });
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
    renderPanel({ rows: [FORMER_HOLDER] });

    await withdrawVacancy(user);

    const announcement = await screen.findByText('Le statut a été réinitialisé');
    expect(announcement.closest('[aria-live="polite"]')).toBeInTheDocument();
    const panel = await screen.findByRole('dialog', { name: "Cour d'appel d'Amiens" });
    await waitFor(() => expect(panel).toHaveFocus());
  });

  it('tells that a reset failed even once the panel moved to another magistrat', async () => {
    const user = userEvent.setup();
    renderPanel({ rows: [FORMER_HOLDER, ANOTHER] });
    const answer = Promise.withResolvers<never>();
    vi.spyOn($api.veilleDesPostes, 'withdrawPositionVacancy').mockReturnValue(answer.promise);
    await confirmWithdrawal(user);

    await user.click(screen.getByRole('button', { name: 'Suivant' }));
    expect(await screen.findByRole('heading', { name: 'ROUX Marie' })).toBeInTheDocument();
    answer.reject(new Error('500'));

    expect(await screen.findByText("Le statut n'a pas pu être réinitialisé")).toBeInTheDocument();
  });

  it('shows the court as vacant again when the panel comes back to it', async () => {
    const user = userEvent.setup();
    renderPanel({ rows: [FORMER_HOLDER, ANOTHER] });
    await withdrawVacancy(user);
    await screen.findByRole('heading', { name: "Cour d'appel d'Amiens" });

    await user.click(screen.getByRole('button', { name: 'Suivant' }));
    expect(await screen.findByRole('heading', { name: 'ROUX Marie' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Précédent' }));

    expect(await screen.findByRole('heading', { name: "Cour d'appel d'Amiens" })).toBeInTheDocument();
  });

  it('tells that an attachment could not be deleted', async () => {
    const user = userEvent.setup();
    renderPanel();
    vi.spyOn($api.veilleDesPostes, 'removePositionVacancyAttachment').mockRejectedValue(failureWith(500));
    await user.click(await screen.findByRole('button', { name: 'Supprimer arrete.pdf' }));
    const confirmation = await screen.findByRole('dialog', { name: 'Supprimer le fichier ?' });
    await user.click(within(confirmation).getByRole('button', { name: 'Supprimer' }));

    expect(await screen.findByText('La suppression de "arrete.pdf" a échoué')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Supprimer arrete.pdf' })).toBeEnabled();
  });

  it('blocks leaving a position still held while a save failed', async () => {
    const user = userEvent.setup();
    renderPanel();
    vi.spyOn($api.veilleDesPostes, 'declarePositionVacancy').mockRejectedValue(new TypeError('network'));
    await user.type(await screen.findByRole('textbox', { name: 'Précisez le motif' }), ' long');
    await user.tab();

    expect(await screen.findByText("Le statut n'a pas été enregistré")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fermer' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: 'CARON Hélène' })).toBeInTheDocument();
  });

  describe('once a successor took the position', () => {
    async function openThenReplaceHolder(beforeReplacing: (detail: HTMLElement) => Promise<void>) {
      const { changeRows, readAgain } = renderPanel({ rows: [FORMER_HOLDER] });
      await beforeReplacing(await screen.findByRole('textbox', { name: 'Précisez le motif' }));

      answerNotFound();
      changeRows([SUCCESSOR]);
      await readAgain();
      expect(await screen.findByText("Ce magistrat n'occupe plus ce poste")).toBeInTheDocument();
    }

    function expectPanelOnFormerHolder() {
      expect(screen.getByRole('dialog', { name: 'CARON Hélène' })).toBeInTheDocument();
      expect(screen.getByText("Ce magistrat n'occupe plus ce poste")).toBeInTheDocument();
    }

    async function expectEscapeToClose(user: UserEvent) {
      await waitFor(() => expect(screen.getByRole('button', { name: 'Fermer' })).toBeEnabled());
      await user.keyboard('{Escape}');
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'CARON Hélène' })).not.toBeInTheDocument(),
      );
    }

    it('stays on the former holder until the panel is left, without taking the focus away', async () => {
      const user = userEvent.setup();
      await openThenReplaceHolder((detail) => user.click(detail));

      expectPanelOnFormerHolder();
      expect(screen.queryByRole('button', { name: 'Réinitialiser le statut' })).not.toBeInTheDocument();
      expect(screen.getByRole('textbox', { name: 'Précisez le motif' })).toHaveFocus();
      await expectEscapeToClose(user);

      openFirstRow();
      expect(await screen.findByRole('dialog', { name: 'PETIT Paul' })).toBeInTheDocument();
    });

    it('lets the panel close on a required field left empty', async () => {
      const user = userEvent.setup();
      await openThenReplaceHolder(async (detail) => {
        await user.clear(detail);
        await user.tab();
        expect(screen.getByRole('button', { name: 'Fermer' })).toBeDisabled();
      });

      expectPanelOnFormerHolder();
      expect(screen.getByRole('textbox', { name: 'Précisez le motif' })).toHaveValue('');
      expect(screen.getByLabelText('Modifier la date de la vacance')).toHaveFocus();
      await expectEscapeToClose(user);
    });

    it('stays on the former holder with what is typed once its save failed', async () => {
      const user = userEvent.setup();
      vi.spyOn($api.veilleDesPostes, 'declarePositionVacancy').mockRejectedValue(failureWith(404));
      await openThenReplaceHolder(async (detail) => {
        await user.clear(detail);
        await user.tab();
      });

      await user.type(screen.getByRole('textbox', { name: 'Précisez le motif' }), 'Disponibilité');
      await user.tab();

      expect(await screen.findByText("Le statut n'a pas pu être enregistré")).toBeInTheDocument();
      expectPanelOnFormerHolder();
      expect(screen.getByRole('textbox', { name: 'Précisez le motif' })).toHaveValue('Disponibilité');
      expect(screen.getByLabelText('Modifier la date de la vacance')).toHaveFocus();
      await expectEscapeToClose(user);
    });

    it('lets the panel close on an attachment waiting to be saved', async () => {
      const user = userEvent.setup();
      await openThenReplaceHolder(async (detail) => {
        await user.clear(detail);
        await user.click(screen.getByRole('button', { name: 'Ajouter des justificatifs' }));
        const modal = await screen.findByRole('dialog', { name: 'Ajouter des justificatifs' });
        await user.upload(
          modal.querySelector<HTMLInputElement>('input[type="file"]')!,
          new File(['a'], 'décret.pdf', { type: 'application/pdf' }),
        );
        await user.click(within(modal).getByRole('button', { name: 'Ajouter' }));
        // the modal closed: the panel is left with the only "Fermer"
        await waitFor(() => expect(screen.getByRole('button', { name: 'Fermer' })).toBeDisabled());
      });

      expectPanelOnFormerHolder();
      expect(screen.getByRole('button', { name: 'Retirer décret.pdf' })).toBeInTheDocument();
      await expectEscapeToClose(user);
    });

    it('blocks leaving on the comment of the court until it is validated, then stays on the former holder', async () => {
      const user = userEvent.setup();
      vi.spyOn($api.veilleDesPostes, 'writeCourtComment').mockResolvedValue({} as never);
      await openThenReplaceHolder(async () =>
        user.type(await screen.findByRole('textbox', { name: 'Commentaire' }), 'Intérim'),
      );

      expectPanelOnFormerHolder();
      expect(screen.getByRole('textbox', { name: 'Commentaire' })).toHaveFocus();
      expect(screen.getByRole('button', { name: 'Fermer' })).toBeDisabled();

      await user.click(screen.getByRole('button', { name: 'Valider' }));

      await waitFor(() => expect(screen.getByRole('button', { name: 'Fermer' })).toBeEnabled());
      expectPanelOnFormerHolder();
    });
  });
});
