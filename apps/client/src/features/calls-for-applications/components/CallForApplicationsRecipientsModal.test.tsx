import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as $api from '@api/sdk';

import { CallForApplicationsRecipientsModal } from './CallForApplicationsRecipientsModal';
import { RECIPIENTS } from './recipients.fixture';

const PROSECUTOR = RECIPIENTS[0]!;

function renderModal(isEdited: boolean, onSaved = vi.fn()) {
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={new QueryClient()}>
        <CallForApplicationsRecipientsModal
          callId="call-1"
          document={{ isEdited, printedFields: ['date', 'recipients'], recipients: RECIPIENTS }}
          onClose={vi.fn()}
          onClosed={vi.fn()}
          onSaved={onSaved}
          open
        />
      </QueryClientProvider>
    </IntlProvider>,
  );
  return within(screen.getByRole('group', { name: PROSECUTOR.name, hidden: true }));
}

describe('CallForApplicationsRecipientsModal', () => {
  afterEach(() => vi.restoreAllMocks());

  it('saves the civility changed with those the document prints', async () => {
    const change = vi
      .spyOn($api.callsForApplications, 'changeCallForApplicationsDocumentRecipients')
      .mockResolvedValue({} as never);
    const onSaved = vi.fn();
    const prosecutor = renderModal(false, onSaved);
    const save = screen.getByRole('button', { name: 'Enregistrer les modifications', hidden: true });
    const user = userEvent.setup();

    expect(prosecutor.getByRole('radio', { name: 'Monsieur', hidden: true })).toBeChecked();
    expect(save).toBeDisabled();
    await user.click(prosecutor.getByRole('radio', { name: 'Madame', hidden: true }));
    expect(screen.getByText(PROSECUTOR.civilities[0]!.line)).toBeInTheDocument();
    await user.click(save);

    expect(change).toHaveBeenCalledWith(
      expect.objectContaining({
        body: {
          recipients: RECIPIENTS.map(({ civility, id }) => ({
            civility: id === PROSECUTOR.id ? 'FEMALE' : civility,
            office: id,
          })),
        },
      }),
    );
    expect(onSaved).toHaveBeenCalled();
  });

  it('keeps the save unavailable while it runs', async () => {
    vi.spyOn($api.callsForApplications, 'changeCallForApplicationsDocumentRecipients').mockReturnValue(
      new Promise(() => {}) as never,
    );
    const prosecutor = renderModal(false);
    const save = screen.getByRole('button', { name: 'Enregistrer les modifications', hidden: true });
    const user = userEvent.setup();

    await user.click(prosecutor.getByRole('radio', { name: 'Madame', hidden: true }));
    await user.click(save);

    expect(save).toBeDisabled();
  });

  it('tells a failed save until another civility is chosen', async () => {
    vi.spyOn($api.callsForApplications, 'changeCallForApplicationsDocumentRecipients').mockRejectedValue(
      new Error('down'),
    );
    const prosecutor = renderModal(false);
    const user = userEvent.setup();

    await user.click(prosecutor.getByRole('radio', { name: 'Madame', hidden: true }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications', hidden: true }));
    expect(await screen.findByText("L'enregistrement a échoué, réessayez")).toBeInTheDocument();
    await user.click(prosecutor.getByRole('radio', { name: 'Monsieur', hidden: true }));

    expect(screen.queryByText("L'enregistrement a échoué, réessayez")).not.toBeInTheDocument();
  });

  it('warns that a rewritten text gives way to a new generated one once a civility changes', async () => {
    const prosecutor = renderModal(true);
    const user = userEvent.setup();

    await user.click(prosecutor.getByRole('radio', { name: 'Madame', hidden: true }));

    expect(
      screen.getByText('Le texte réécrit sera remplacé par un nouveau texte généré avec ces civilités'),
    ).toBeInTheDocument();
  });

  it('warns of nothing on a rewritten text while no civility changes', () => {
    renderModal(true);

    expect(
      screen.queryByText('Le texte réécrit sera remplacé par un nouveau texte généré avec ces civilités'),
    ).not.toBeInTheDocument();
  });

  it('warns of nothing on a generated text', async () => {
    const prosecutor = renderModal(false);
    const user = userEvent.setup();

    await user.click(prosecutor.getByRole('radio', { name: 'Madame', hidden: true }));

    expect(
      screen.queryByText('Le texte réécrit sera remplacé par un nouveau texte généré avec ces civilités'),
    ).not.toBeInTheDocument();
  });
});
