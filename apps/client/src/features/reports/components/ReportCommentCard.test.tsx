import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { describe, expect, it, vi } from 'vitest';

import { ReportCommentCard } from './ReportCommentCard';

vi.mock('@/shared/ui/toast', () => ({ useToasts: () => ({ error: vi.fn() }) }));

function renderComment(comment: string | null) {
  return render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <ReportCommentCard comment={comment} onUpdate={() => undefined} />
    </IntlProvider>,
  );
}

describe('ReportCommentCard', () => {
  it('announces no save on a report never written', async () => {
    renderComment(null);

    expect(await screen.findByRole('textbox', { name: 'Rapport' })).toHaveTextContent('');
    expect(screen.queryByText('Enregistrement…')).not.toBeInTheDocument();
    expect(screen.getByText('Enregistré')).toBeInTheDocument();
  });

  it('announces the save still to come of a report just emptied', async () => {
    renderComment('<p>Avis favorable</p>');
    const report = await screen.findByRole('textbox', { name: 'Rapport' });
    expect(screen.getByText('Enregistré')).toBeInTheDocument();

    await userEvent.clear(report);

    expect(await screen.findByText('Enregistrement…')).toBeInTheDocument();
    expect(report).toHaveTextContent('');
  });
});
