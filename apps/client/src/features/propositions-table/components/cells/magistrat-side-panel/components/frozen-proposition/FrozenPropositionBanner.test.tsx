import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { describe, expect, it } from 'vitest';

import { FrozenPropositionBanner } from './FrozenPropositionBanner';

function renderNotice(lockedReason: 'ARCHIVED_SESSION' | 'RESTITUE') {
  return render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <FrozenPropositionBanner lockedReason={lockedReason} />
    </IntlProvider>,
  );
}

describe('FrozenPropositionBanner', () => {
  it('names the archive', () => {
    renderNotice('ARCHIVED_SESSION');

    expect(screen.getByText("Session archivée : ce dossier n'est plus modifiable")).toBeVisible();
  });

  it('names the procès-verbal', () => {
    renderNotice('RESTITUE');

    expect(
      screen.getByText(
        "Cette proposition figure avec une issue définitive dans un procès-verbal validé. Elle n'est plus modifiable",
      ),
    ).toBeVisible();
  });
});
