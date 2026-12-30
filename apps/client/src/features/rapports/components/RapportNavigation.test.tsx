import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { getGdsRapportPath } from '@/utils/route-path.utils';
import type { ListedMembreSessionRapportsDto } from '@api/types';

import { RapportNavigation } from './RapportNavigation';

let items: ListedMembreSessionRapportsDto['items'];

vi.mock('@queries/auth.queries', () => ({ useUser: () => ({ user: { id: 'user-1' } }) }));
vi.mock('@queries/membres.queries', () => ({
  useListMembreSessionRapports: () => ({ data: { items } }),
}));

function makeRapport(
  overrides: Partial<ListedMembreSessionRapportsDto['items'][number]>,
): ListedMembreSessionRapportsDto['items'][number] {
  return {
    name: 'KOFFI Aminata',
    number: 1,
    propositionId: 'proposition-1',
    rapport: { id: 'rapport-1', state: 'IN_PROGRESS' },
    ...overrides,
  };
}

function renderNavigation(rapportId: string) {
  return render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <MemoryRouter>
        <RapportNavigation rapportId={rapportId} sessionId="session-1" />
      </MemoryRouter>
    </IntlProvider>,
  );
}

describe('RapportNavigation', () => {
  beforeEach(() => {
    items = [
      makeRapport({}),
      makeRapport({
        name: 'AUBRY Gaspard',
        number: 3,
        propositionId: 'proposition-3',
        rapport: { id: 'rapport-2', state: 'IN_PROGRESS' },
      }),
      makeRapport({
        name: 'BENALI Sofia',
        number: 4,
        propositionId: 'proposition-4',
        rapport: { id: 'rapport-3', state: 'SUPPORTED' },
      }),
    ];
  });

  it('links to the surrounding rapports of the session', () => {
    renderNavigation('rapport-2');

    expect(screen.getByRole('link', { name: 'Précédent : n°1 - KOFFI Aminata' })).toHaveAttribute(
      'href',
      getGdsRapportPath('rapport-1'),
    );
    expect(screen.getByRole('link', { name: 'Suivant : n°4 - BENALI Sofia' })).toHaveAttribute(
      'href',
      getGdsRapportPath('rapport-3'),
    );
  });

  it('offers no previous rapport on the first one', () => {
    renderNavigation('rapport-1');

    expect(screen.queryByRole('link', { name: /Précédent/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Suivant : n°3 - AUBRY Gaspard' })).toBeInTheDocument();
  });

  it('offers no next rapport on the last one', () => {
    renderNavigation('rapport-3');

    expect(screen.getByRole('link', { name: 'Précédent : n°3 - AUBRY Gaspard' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Suivant/ })).not.toBeInTheDocument();
  });

  it('names a rapport without a proposition number by the magistrat alone', () => {
    items = [
      items[0],
      makeRapport({ name: 'PEREIRA Lucas', number: null, rapport: { id: 'rapport-9', state: 'NEW' } }),
    ];
    renderNavigation('rapport-1');

    expect(screen.getByRole('link', { name: 'Suivant : PEREIRA Lucas' })).toBeInTheDocument();
  });

  it('shows nothing when the membre has this single rapport', () => {
    items = [items[0]];
    const { container } = renderNavigation('rapport-1');

    expect(container).toBeEmptyDOMElement();
  });

  it('shows nothing when the membre has no rapport in this session', () => {
    items = [];
    const { container } = renderNavigation('rapport-1');

    expect(container).toBeEmptyDOMElement();
  });
});
