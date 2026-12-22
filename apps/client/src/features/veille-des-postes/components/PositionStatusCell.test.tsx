import { fireEvent, render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { HolderStatus } from '@queries/veille-des-postes.queries';

import { PositionStatusCell } from './PositionStatusCell';

const OCCUPIED: HolderStatus = { detail: null, hint: null, id: 'OCCUPIED', label: 'Occupé', reason: null };
const DECLARED: HolderStatus = {
  detail: 'Depuis le 05/01/2026',
  hint: null,
  id: 'VACANT',
  label: 'Vacant',
  reason: { id: 'RETIREMENT', label: 'Retraite' },
};

function renderCell(page: string, props: { attachmentCount: number; status: HolderStatus }) {
  const onOpen = vi.fn();
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <MemoryRouter initialEntries={[page]}>
        <PositionStatusCell
          alerts={[]}
          editLabel="Modifier le statut"
          holderName="CARON Hélène"
          onOpen={onOpen}
          {...props}
        />
      </MemoryRouter>
    </IntlProvider>,
  );
  return onOpen;
}

describe('PositionStatusCell', () => {
  it.each([
    ['the secretariat', ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES],
    ['a member', ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES],
  ])('shows %s the reason and the date of a vacancy', (_, page) => {
    renderCell(page, { attachmentCount: 0, status: DECLARED });

    expect(screen.getByText('Retraite')).toBeInTheDocument();
    expect(screen.getByText('Depuis le 05/01/2026')).toBeInTheDocument();
  });

  it('describes another reason with its detail, within reach of the keyboard', () => {
    renderCell(ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES, {
      attachmentCount: 0,
      status: { ...DECLARED, hint: 'Détachement', reason: { id: 'OTHER', label: 'Autre motif' } },
    });

    const reason = screen.getByText('Autre motif').parentElement;
    expect(reason).toHaveAccessibleDescription('Détachement');
    expect(reason).toHaveAttribute('tabindex', '0');
  });

  it('gives the secretariat its pencil and no link to the attachments', () => {
    renderCell(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES, { attachmentCount: 1, status: DECLARED });

    expect(screen.getByRole('button')).toHaveAccessibleName('Modifier le statut');
  });

  it.each([
    [1, 'Voir le justificatif de la vacance de CARON Hélène'],
    [2, 'Voir les 2 justificatifs de la vacance de CARON Hélène'],
  ])('opens the panel to a member from a vacancy with %i attachments', (attachmentCount, name) => {
    const onOpen = renderCell(ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES, {
      attachmentCount,
      status: DECLARED,
    });

    fireEvent.click(screen.getByRole('button', { name }));

    expect(onOpen).toHaveBeenCalledOnce();
  });

  it.each([
    ['a held position', OCCUPIED],
    ['a vacancy without attachment', DECLARED],
  ])('gives a member no button on %s', (_, status) => {
    renderCell(ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES, { attachmentCount: 0, status });

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
