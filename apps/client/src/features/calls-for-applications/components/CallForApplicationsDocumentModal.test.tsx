import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as $api from '@api/sdk';

import { CallForApplicationsDocumentModal } from './CallForApplicationsDocumentModal';

const CALL = {
  deadline: { day: 15, month: 1, year: 2027 },
  id: 'call-1',
  publishedOn: { day: 7, month: 12, year: 2026 },
  guidelinesAdaptationCheckRequired: false,
};

const PROFILED_COUNSELLOR = {
  adaptsGuidelines: false,
  chamber: null,
  id: 'post-1',
  label: 'Conseiller (profilé)',
  position: { id: 'COUNSELLOR', label: 'Conseiller' },
  precision: 'chargé de mission',
  precisionLabel: 'Précision du poste profilé de conseiller',
  profiled: true,
  profiledPostId: '0b6f5c1e-3a52-4c7e-9a1d-2f8e4b7c9d10',
  title: 'Conseiller',
} as const;

const SIGNATORIES = [
  { id: 'PRESIDENT_SIEGE', label: 'Présidente de la formation du siège : Claire DUPONT' },
  {
    id: 'PRESIDENT_SUPPLEANT_SIEGE',
    label: 'Président suppléant de la formation du siège : Paul MARTIN',
  },
] as const;

function renderModal(
  document: { date: { day: number; month: number; year: number }; isEdited: boolean } | null,
  options: {
    printedFields?: readonly ('deadline' | 'precisions' | 'signatory')[];
    targetPositions?: readonly (typeof PROFILED_COUNSELLOR)[];
    guidelinesAdaptationCheckRequired?: boolean;
    signatories?: readonly (typeof SIGNATORIES)[number][];
  } = {},
) {
  const printed = document && {
    ...document,
    printedFields: options.printedFields ?? (['deadline', 'precisions', 'signatory'] as const),
    signatory: 'PRESIDENT_SIEGE' as const,
  };
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={new QueryClient()}>
        <CallForApplicationsDocumentModal
          call={{
            ...CALL,
            targetPositions: [...(options.targetPositions ?? [])],
            guidelinesAdaptationCheckRequired: options.guidelinesAdaptationCheckRequired ?? false,
          }}
          document={printed}
          onClose={vi.fn()}
          onClosed={vi.fn()}
          onSaved={vi.fn()}
          open
          signatories={[...(options.signatories ?? [])]}
        />
      </QueryClientProvider>
    </IntlProvider>,
  );
}

describe('CallForApplicationsDocumentModal', () => {
  beforeEach(() => {
    vi.spyOn($api.callsForApplications, 'findCallForApplicationsForm').mockResolvedValue({
      data: { positionPrecisionMaxLength: 500 },
    } as never);
  });
  afterEach(() => vi.restoreAllMocks());

  it('keeps the metadata of a document unsaved until one of them changes', async () => {
    renderModal({ date: { day: 2, month: 12, year: 2026 }, isEdited: false });
    const save = screen.getByRole('button', { name: 'Enregistrer les modifications', hidden: true });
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

  it('warns that a rewritten text gives way to a new generated one once its signatory changes', async () => {
    renderModal({ date: { day: 2, month: 12, year: 2026 }, isEdited: true }, { signatories: SIGNATORIES });
    const user = userEvent.setup();

    await user.click(screen.getByLabelText(SIGNATORIES[1].label));

    expect(
      screen.getByText('Le texte réécrit sera remplacé par un nouveau texte généré avec ces métadonnées'),
    ).toBeInTheDocument();
  });

  it('keeps quiet on a signatory the template does not print', async () => {
    renderModal(
      { date: { day: 2, month: 12, year: 2026 }, isEdited: true },
      { printedFields: ['deadline'], signatories: SIGNATORIES },
    );
    const user = userEvent.setup();

    await user.click(screen.getByLabelText(SIGNATORIES[1].label));

    expect(
      screen.queryByText('Le texte réécrit sera remplacé par un nouveau texte généré avec ces métadonnées'),
    ).not.toBeInTheDocument();
  });

  it('saves the signatory chosen as a change of the document', async () => {
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplicationsDocument')
      .mockResolvedValue({} as never);
    renderModal({ date: { day: 2, month: 12, year: 2026 }, isEdited: false }, { signatories: SIGNATORIES });
    const save = screen.getByRole('button', { name: 'Enregistrer les modifications', hidden: true });
    const user = userEvent.setup();

    expect(save).toBeDisabled();
    await user.click(screen.getByLabelText(SIGNATORIES[1].label));
    await user.click(save);

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ body: expect.objectContaining({ signatory: 'PRESIDENT_SUPPLEANT_SIEGE' }) }),
    );
  });

  it('offers no choice of signatory with a single one', () => {
    renderModal(
      { date: { day: 2, month: 12, year: 2026 }, isEdited: false },
      { signatories: SIGNATORIES.slice(0, 1) },
    );

    expect(screen.queryByRole('radio', { hidden: true })).not.toBeInTheDocument();
  });

  it('waits for the precision of each profiled position and saves the one typed', async () => {
    const update = vi
      .spyOn($api.callsForApplications, 'updateCallForApplicationsDocument')
      .mockResolvedValue({} as never);
    renderModal(
      { date: { day: 2, month: 12, year: 2026 }, isEdited: false },
      { targetPositions: [PROFILED_COUNSELLOR] },
    );
    const precision = screen.getByLabelText(/Précision du poste profilé de conseiller/, {
      selector: 'textarea',
    });
    const save = screen.getByRole('button', { name: 'Enregistrer les modifications', hidden: true });
    const user = userEvent.setup();

    expect(precision).toHaveValue('chargé de mission');
    await user.clear(precision);
    expect(save).toBeDisabled();
    await user.type(precision, 'affecté au service de documentation');
    await user.click(save);

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          precisions: [{ id: 'post-1', precision: 'affecté au service de documentation' }],
        }),
      }),
    );
  });

  it.each([
    { document: null, guidelinesAdaptationCheckRequired: true, shown: true },
    { document: null, guidelinesAdaptationCheckRequired: false, shown: false },
    {
      document: { date: { day: 2, month: 12, year: 2026 }, isEdited: false },
      guidelinesAdaptationCheckRequired: true,
      shown: false,
    },
  ])(
    'reminds to check a call without an adaptation of the guidelines only before generating its document: $shown',
    ({ document, guidelinesAdaptationCheckRequired, shown }) => {
      renderModal(document, { guidelinesAdaptationCheckRequired });

      expect(!!screen.queryByText(/n'indique aucune adaptation des lignes directrices de gestion/)).toBe(
        shown,
      );
    },
  );

  it('limits each precision to the length the API accepts', async () => {
    renderModal(
      { date: { day: 2, month: 12, year: 2026 }, isEdited: false },
      { targetPositions: [PROFILED_COUNSELLOR] },
    );
    const precision = screen.getByLabelText(/Précision du poste profilé de conseiller/, {
      selector: 'textarea',
    });

    await waitFor(() => expect(precision).toHaveAttribute('maxlength', '500'));
  });

  it('warns that a rewritten text gives way to a new generated one once a precision changes', async () => {
    renderModal(
      { date: { day: 2, month: 12, year: 2026 }, isEdited: true },
      { targetPositions: [PROFILED_COUNSELLOR] },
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
