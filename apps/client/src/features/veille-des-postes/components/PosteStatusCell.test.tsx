import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { DetailedPosteStatus } from '@queries/veille-des-postes.queries';

import { PosteStatusCell } from './PosteStatusCell';

const OCCUPIED: DetailedPosteStatus = {
  detail: null,
  hint: null,
  id: 'OCCUPIED',
  label: 'Occupé',
  reason: null,
};
const DECLARED: DetailedPosteStatus = {
  detail: 'Depuis le 05/01/2026',
  hint: null,
  id: 'VACANT',
  label: 'Vacant',
  reason: { id: 'RETRAITE', label: 'Retraite' },
};

function renderCell(page: string, status: DetailedPosteStatus) {
  const onOpen = vi.fn();
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <MemoryRouter initialEntries={[page]}>
        <PosteStatusCell alerts={[]} editLabel="Modifier le statut" onOpen={onOpen} status={status} />
      </MemoryRouter>
    </IntlProvider>,
  );
  return onOpen;
}

describe('PosteStatusCell', () => {
  it.each([
    ['the secretariat', ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES],
    ['a membre', ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES],
  ])('shows %s the reason and the date of a vacance', (_, page) => {
    renderCell(page, DECLARED);

    expect(screen.getByText('Retraite')).toBeInTheDocument();
    expect(screen.getByText('Depuis le 05/01/2026')).toBeInTheDocument();
  });

  it('describes another reason with its detail, within reach of the keyboard', () => {
    renderCell(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES, {
      ...DECLARED,
      hint: 'Détachement',
      reason: { id: 'AUTRE', label: 'Autre motif' },
    });

    const reason = screen.getByText('Autre motif').parentElement;
    expect(reason).toHaveAccessibleDescription('Détachement');
    expect(reason).toHaveAttribute('tabindex', '0');
  });

  it('gives the secretariat its pencil', () => {
    renderCell(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES, DECLARED);

    expect(screen.getByRole('button')).toHaveAccessibleName('Modifier le statut');
  });

  it.each([
    ['a held poste', OCCUPIED],
    ['a vacance', DECLARED],
  ])('gives a membre no button on %s', (_, status) => {
    renderCell(ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES, status);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
