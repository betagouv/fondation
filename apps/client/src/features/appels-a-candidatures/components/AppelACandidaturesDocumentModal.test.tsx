import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as $api from '@api/sdk';

import { AppelACandidaturesDocumentModal } from './AppelACandidaturesDocumentModal';

const APPEL = {
  deadline: { day: 15, month: 1, year: 2027 },
  id: 'appel-1',
  lignesDirectricesDeGestionCheckRequired: false,
  publishedOn: { day: 7, month: 12, year: 2026 },
};

const PROFILED_CONSEILLER = {
  adaptsLignesDirectricesDeGestion: false,
  chambre: null,
  fonction: { id: 'CONSEILLER', label: 'Conseiller' },
  id: 'poste-1',
  label: 'Conseiller (profilé)',
  posteProfileId: '0b6f5c1e-3a52-4c7e-9a1d-2f8e4b7c9d10',
  precision: 'chargé de mission',
  precisionLabel: 'Précision du poste profilé de conseiller',
  profiled: true,
  title: 'Conseiller',
} as const;

const SIGNATAIRES = [
  { id: 'PRESIDENT_SIEGE', label: 'Présidente de la formation du siège : Claire DUPONT' },
  {
    id: 'PRESIDENT_SUPPLEANT_SIEGE',
    label: 'Président suppléant de la formation du siège : Paul MARTIN',
  },
] as const;

function renderModal(
  document: { date: { day: number; month: number; year: number }; isEdited: boolean } | null,
  options: {
    lignesDirectricesDeGestionCheckRequired?: boolean;
    printedFields?: readonly ('deadline' | 'precisions' | 'signataire')[];
    signataires?: readonly (typeof SIGNATAIRES)[number][];
    targetPostes?: readonly (typeof PROFILED_CONSEILLER)[];
  } = {},
) {
  const printed = document && {
    ...document,
    printedFields: options.printedFields ?? (['deadline', 'precisions', 'signataire'] as const),
    signataire: 'PRESIDENT_SIEGE' as const,
  };
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={new QueryClient()}>
        <AppelACandidaturesDocumentModal
          appel={{
            ...APPEL,
            lignesDirectricesDeGestionCheckRequired: options.lignesDirectricesDeGestionCheckRequired ?? false,
            targetPostes: [...(options.targetPostes ?? [])],
          }}
          document={printed}
          onClose={vi.fn()}
          onClosed={vi.fn()}
          onSaved={vi.fn()}
          open
          signataires={[...(options.signataires ?? [])]}
        />
      </QueryClientProvider>
    </IntlProvider>,
  );
}

describe('AppelACandidaturesDocumentModal', () => {
  beforeEach(() => {
    vi.spyOn($api.appelsACandidatures, 'findAppelACandidaturesForm').mockResolvedValue({
      data: { postePrecisionMaxLength: 500 },
    } as never);
  });
  afterEach(() => vi.restoreAllMocks());

  it('keeps the metadata of a document unsaved until one of them changes', async () => {
    renderModal({ date: { day: 2, month: 12, year: 2026 }, isEdited: false });
    const save = screen.getByRole('button', { hidden: true, name: 'Enregistrer les modifications' });
    const user = userEvent.setup();

    expect(save).toBeDisabled();
    await user.clear(screen.getByLabelText(/Date limite/, { selector: 'input' }));
    await user.type(screen.getByLabelText(/Date limite/, { selector: 'input' }), '2027-01-20');

    expect(save).toBeEnabled();
  });

  it('warns that a rewritten text gives way to a new generated one only once the deadline it prints changes', async () => {
    renderModal({ date: { day: 2, month: 12, year: 2026 }, isEdited: true });
    const warning = 'Le texte réécrit sera remplacé par un nouveau texte généré avec ces métadonnées';
    const user = userEvent.setup();

    expect(screen.queryByText(warning)).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText(/Date limite/, { selector: 'input' }));
    await user.type(screen.getByLabelText(/Date limite/, { selector: 'input' }), '2027-01-20');

    expect(screen.getByText(warning)).toBeInTheDocument();
  });

  it('warns that a rewritten text gives way to a new generated one once its signataire changes', async () => {
    renderModal({ date: { day: 2, month: 12, year: 2026 }, isEdited: true }, { signataires: SIGNATAIRES });
    const user = userEvent.setup();

    await user.click(screen.getByLabelText(SIGNATAIRES[1].label));

    expect(
      screen.getByText('Le texte réécrit sera remplacé par un nouveau texte généré avec ces métadonnées'),
    ).toBeInTheDocument();
  });

  it('keeps quiet on a signataire the template does not print', async () => {
    renderModal(
      { date: { day: 2, month: 12, year: 2026 }, isEdited: true },
      { printedFields: ['deadline'], signataires: SIGNATAIRES },
    );
    const user = userEvent.setup();

    await user.click(screen.getByLabelText(SIGNATAIRES[1].label));

    expect(
      screen.queryByText('Le texte réécrit sera remplacé par un nouveau texte généré avec ces métadonnées'),
    ).not.toBeInTheDocument();
  });

  it('saves the signataire chosen as a change of the document', async () => {
    const update = vi
      .spyOn($api.appelsACandidatures, 'updateAppelACandidaturesDocument')
      .mockResolvedValue({} as never);
    renderModal({ date: { day: 2, month: 12, year: 2026 }, isEdited: false }, { signataires: SIGNATAIRES });
    const save = screen.getByRole('button', { hidden: true, name: 'Enregistrer les modifications' });
    const user = userEvent.setup();

    expect(save).toBeDisabled();
    await user.click(screen.getByLabelText(SIGNATAIRES[1].label));
    await user.click(save);

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ body: expect.objectContaining({ signataire: 'PRESIDENT_SUPPLEANT_SIEGE' }) }),
    );
  });

  it('offers no choice of signataire with a single one', () => {
    renderModal(
      { date: { day: 2, month: 12, year: 2026 }, isEdited: false },
      { signataires: SIGNATAIRES.slice(0, 1) },
    );

    expect(screen.queryByRole('radio', { hidden: true })).not.toBeInTheDocument();
  });

  it('waits for the precision of each profiled fonction and saves the one typed', async () => {
    const update = vi
      .spyOn($api.appelsACandidatures, 'updateAppelACandidaturesDocument')
      .mockResolvedValue({} as never);
    renderModal(
      { date: { day: 2, month: 12, year: 2026 }, isEdited: false },
      { targetPostes: [PROFILED_CONSEILLER] },
    );
    const precision = screen.getByLabelText(/Précision du poste profilé de conseiller/, {
      selector: 'textarea',
    });
    const save = screen.getByRole('button', { hidden: true, name: 'Enregistrer les modifications' });
    const user = userEvent.setup();

    expect(precision).toHaveValue('chargé de mission');
    await user.clear(precision);
    expect(save).toBeDisabled();
    await user.type(precision, 'affecté au service de documentation');
    await user.click(save);

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          precisions: [{ id: 'poste-1', precision: 'affecté au service de documentation' }],
        }),
      }),
    );
  });

  it.each([
    { document: null, lignesDirectricesDeGestionCheckRequired: true, shown: true },
    { document: null, lignesDirectricesDeGestionCheckRequired: false, shown: false },
    {
      document: { date: { day: 2, month: 12, year: 2026 }, isEdited: false },
      lignesDirectricesDeGestionCheckRequired: true,
      shown: false,
    },
  ])(
    'reminds to check an appel without an adaptation of the lignes directrices de gestion only before generating its document: $shown',
    ({ document, lignesDirectricesDeGestionCheckRequired, shown }) => {
      renderModal(document, { lignesDirectricesDeGestionCheckRequired });

      expect(!!screen.queryByText(/n'indique aucune adaptation des lignes directrices de gestion/)).toBe(
        shown,
      );
    },
  );

  it('limits each precision to the length the API accepts', async () => {
    renderModal(
      { date: { day: 2, month: 12, year: 2026 }, isEdited: false },
      { targetPostes: [PROFILED_CONSEILLER] },
    );
    const precision = screen.getByLabelText(/Précision du poste profilé de conseiller/, {
      selector: 'textarea',
    });

    await waitFor(() => expect(precision).toHaveAttribute('maxlength', '500'));
  });

  it('warns that a rewritten text gives way to a new generated one once a precision changes', async () => {
    renderModal(
      { date: { day: 2, month: 12, year: 2026 }, isEdited: true },
      { targetPostes: [PROFILED_CONSEILLER] },
    );
    const user = userEvent.setup();

    await user.type(
      screen.getByLabelText(/Précision du poste profilé de conseiller/, { selector: 'textarea' }),
      ' au SDER',
    );

    expect(
      screen.getByText('Le texte réécrit sera remplacé par un nouveau texte généré avec ces métadonnées'),
    ).toBeInTheDocument();
  });
});
