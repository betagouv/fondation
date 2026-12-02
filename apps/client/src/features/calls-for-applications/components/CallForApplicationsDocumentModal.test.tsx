import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { describe, expect, it, vi } from 'vitest';

import { CallForApplicationsDocumentModal } from './CallForApplicationsDocumentModal';

const CALL = {
  deadline: { day: 15, month: 1, year: 2027 },
  id: 'call-1',
  publishedOn: { day: 7, month: 12, year: 2026 },
};

function renderModal(document: { date: { day: number; month: number; year: number }; isEdited: boolean }) {
  const printed = { ...document, printedDates: ['deadline'] as const };
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={new QueryClient()}>
        <CallForApplicationsDocumentModal
          call={CALL}
          document={printed}
          onClose={vi.fn()}
          onClosed={vi.fn()}
          onSaved={vi.fn()}
          open
        />
      </QueryClientProvider>
    </IntlProvider>,
  );
}

describe('CallForApplicationsDocumentModal', () => {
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
});
