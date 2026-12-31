import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';

import { TargetJuridictionsPicker } from './TargetJuridictionsPicker';

const JURIDICTIONS = Array.from({ length: 12 }, (_, index) => ({
  id: `TJ  ${index}`,
  label: `Tribunal judiciaire ${index}`,
  shortLabel: `TJ ${index}`,
  type: 'TRIBUNAL_JUDICIAIRE' as const,
}));

function renderPicker(checked: string[]) {
  return render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <TargetJuridictionsPicker
        checked={checked}
        isEmpty={checked.length === 0}
        juridictionGroup={{
          juridictions: JURIDICTIONS,
          type: { id: 'TRIBUNAL_JUDICIAIRE', label: 'Tribunaux judiciaires' },
          typeInSentence: 'tribunaux judiciaires',
        }}
        lignesDirectricesDeGestionAdaptations={[]}
        onChange={() => {}}
        onLignesDirectricesDeGestionAdaptationsChange={() => {}}
      />
    </IntlProvider>,
  );
}

describe('TargetJuridictionsPicker', () => {
  it('shows every juridiction chosen once folded by its short name', async () => {
    const { container } = renderPicker(JURIDICTIONS.map(({ id }) => id));

    expect(screen.getAllByRole('listitem')).toHaveLength(12);
    expect(screen.getByText('TJ 3')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Tribunal judiciaire 3')).toHaveClass('fr-sr-only');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('opens on its list while no juridiction is chosen', () => {
    renderPicker([]);

    expect(
      screen.getByRole('button', { name: 'Masquer la liste des tribunaux judiciaires' }),
    ).toHaveAttribute('aria-expanded', 'true');
  });
});
