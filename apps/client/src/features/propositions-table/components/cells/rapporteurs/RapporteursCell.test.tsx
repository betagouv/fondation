import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { describe, expect, it } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { makeSessionProposition } from '@/test-utils/factories/session-proposition.factory';
import { authKeys } from '@queries/auth.queries';

import { RapporteursCell } from './RapporteursCell';

const LYON = { id: 'CA  LYON', label: "Cour d'appel de Lyon" };

const CAMILLE = { firstName: 'Camille', id: 'camille', lastName: 'Commun' };
const PAUL = { firstName: 'Paul', id: 'paul', lastName: 'Parquet' };

function renderCell(
  excludingMembres: (typeof CAMILLE)[],
  magistratExcludingRapporteurIds: readonly string[] = [],
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(authKeys.introspectSession(), { ...PAUL, role: 'MEMBRE_DU_SIEGE' });

  const proposition = makeSessionProposition({
    excludedJuridictionConflicts: excludingMembres.map((membre) => ({ juridiction: LYON, membre })),
    rapporteurs: [CAMILLE, PAUL],
    rapporteurWarnings: magistratExcludingRapporteurIds.map((id) => ({ id, reason: 'EXCLUDED_MAGISTRAT' })),
  });

  return render(
    <QueryClientProvider client={client}>
      <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
        <RapporteursCell proposition={proposition} />
      </IntlProvider>
    </QueryClientProvider>,
  );
}

describe('RapporteursCell', () => {
  it('names each rapporteur in its own tooltip, and addresses the current user', () => {
    renderCell([]);

    expect(screen.getAllByRole('tooltip', { hidden: true }).map((tooltip) => tooltip.textContent)).toEqual([
      'Vous',
      'Camille COMMUN',
    ]);
  });

  it('states the excluded juridiction in the tooltip of the rapporteur it concerns', () => {
    renderCell([CAMILLE]);

    expect(screen.getAllByRole('tooltip', { hidden: true }).map((tooltip) => tooltip.textContent)).toEqual([
      'Vous',
      `Juridiction exclue pour Camille COMMUN : ${LYON.label}`,
    ]);
  });

  it('states it for every rapporteur sharing that juridiction', () => {
    renderCell([CAMILLE, PAUL]);

    expect(screen.getAllByRole('tooltip', { hidden: true }).map((tooltip) => tooltip.textContent)).toEqual([
      `Juridiction exclue pour Paul PARQUET : ${LYON.label}`,
      `Juridiction exclue pour Camille COMMUN : ${LYON.label}`,
    ]);
  });

  it('flags the excluded rapporteur only, and leaves the icon silent for screen readers', () => {
    const { container } = renderCell([CAMILLE]);

    const [paul, camille] = screen.getAllByRole('listitem');
    expect(within(camille).getByText('CC')).toBeInTheDocument();
    expect(container.querySelectorAll('.fr-icon-error-line')).toHaveLength(1);
    expect(within(paul).queryByRole('img')).not.toBeInTheDocument();
  });

  it('warns about a rapporteur in place who excluded the proposed magistrat since', () => {
    renderCell([CAMILLE], [CAMILLE.id]);

    expect(screen.getAllByRole('tooltip', { hidden: true }).map((tooltip) => tooltip.textContent)).toEqual([
      'Vous',
      `Juridiction exclue pour Camille COMMUN : ${LYON.label}. Magistrat proposé exclu pour Camille COMMUN`,
    ]);
  });
});
