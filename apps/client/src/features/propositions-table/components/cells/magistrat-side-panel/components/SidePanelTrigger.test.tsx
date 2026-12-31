import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { IntlProvider } from 'react-intl';
import { describe, expect, it, vi } from 'vitest';

import { SidePanelProvider } from '../context/SidePanelProvider';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { DataMemoryRouter } from '@/test-utils/DataMemoryRouter';
import {
  makeSessionProposition,
  type PropositionOverrides,
} from '@/test-utils/factories/session-proposition.factory';

import { SidePanelTrigger } from './SidePanelTrigger';

const SG_ROUTE = '/secretariat-general/gds/session/session-1';
const MEMBRE_ROUTE = '/transparences/pouvoir-de-proposition-du-garde-des-sceaux/sessions/session-1';

function renderTrigger(overrides: PropositionOverrides, route = SG_ROUTE) {
  const proposition = makeSessionProposition(overrides);

  return render(
    <DataMemoryRouter initialEntries={[route]}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <IntlProvider defaultLocale="fr" locale="fr">
          <NuqsTestingAdapter hasMemory>
            <ConfirmModalProvider>
              <SidePanelProvider
                isFetching={false}
                onEndReached={vi.fn()}
                propositions={[proposition]}
                totalCount={1}
              >
                <SidePanelTrigger proposition={proposition} />
              </SidePanelProvider>
            </ConfirmModalProvider>
          </NuqsTestingAdapter>
        </IntlProvider>
      </QueryClientProvider>
    </DataMemoryRouter>,
  );
}

describe('SidePanelTrigger', () => {
  it.each([
    ['Voir avec le président', true],
    ['   ', false],
  ])('should count the comment %j among the annotations: %s', (comment, counted) => {
    renderTrigger({ comment });

    expect(screen.queryByRole('img', { name: 'Ce dossier a des annotations (commentaire)' }) !== null).toBe(
      counted,
    );
  });

  it('should display the full magistrat name', () => {
    const { container } = renderTrigger({ content: { nomMagistrat: 'DUPONT DE LA TOUR Anne-Charlotte' } });

    expect(container).toHaveTextContent('DUPONT DE LA TOUR Anne-Charlotte');
  });

  it('should keep the last word of the name and the icons in an unbreakable group', () => {
    renderTrigger({
      auditionDate: { day: 12, month: 4, year: 2099 },
      content: { nomMagistrat: 'DUPONT DE LA TOUR Anne-Charlotte' },
      memo: { value: 'un mémo', visibility: 'VISIBLE' },
    });

    const nowrapGroup = screen
      .getByRole('img', { name: 'Une audition est prévue' })
      .closest('.whitespace-nowrap');

    expect(nowrapGroup).toHaveTextContent('Anne-Charlotte');
    expect(nowrapGroup).not.toHaveTextContent('TOUR');
    expect(nowrapGroup).toContainElement(
      screen.getByRole('img', { name: 'Ce dossier a des annotations (mémo)' }),
    );
  });

  it('should keep the married name and the icons in an unbreakable group', () => {
    renderTrigger({
      auditionDate: { day: 12, month: 4, year: 2099 },
      content: { nomMagistrat: 'SKŁODOWSKA Marie (ép. CURIE)' },
    });

    const nowrapGroup = screen
      .getByRole('img', { name: 'Une audition est prévue' })
      .closest('.whitespace-nowrap');

    expect(nowrapGroup).toHaveTextContent('(ép. CURIE)');
    expect(nowrapGroup).not.toHaveTextContent('Marie');
  });

  it('should not display an attachment icon', () => {
    renderTrigger({ hasAttachment: true });

    expect(screen.queryByRole('img', { name: 'Au moins une pièce jointe est présente' })).toBeNull();
  });

  it('should warn about the missing evaluation next to the name', () => {
    renderTrigger({ missingEvaluation: true });

    expect(screen.getByRole('button')).toHaveAccessibleDescription(
      'Évaluation manquante dans le dossier administratif LOLFI',
    );
  });

  it('should tell a membre the magistrat is to be summoned without warning them', () => {
    renderTrigger({ auditionRequired: true }, MEMBRE_ROUTE);

    expect(screen.getByRole('img', { name: 'Magistrat à convoquer en audition' })).toBeInTheDocument();
    expect(screen.getByRole('button')).not.toHaveAccessibleDescription();
  });

  it('should gather the expected audition and the missing evaluation in a single warning', () => {
    renderTrigger({ auditionRequired: true, auditionRequirement: 'POSTE', missingEvaluation: true });

    expect(screen.getByRole('button')).toHaveAccessibleDescription(
      'Une audition est à prévoir pour ce poste. Évaluation manquante dans le dossier administratif LOLFI',
    );
  });

  it('should list the warnings one per line in the tooltip', () => {
    const { container } = renderTrigger({
      auditionRequired: true,
      auditionRequirement: 'POSTE',
      missingEvaluation: true,
    });

    const lines = container.querySelectorAll('[role="tooltip"] li');

    expect([...lines].map((line) => line.textContent)).toEqual([
      '- Une audition est à prévoir pour ce poste',
      '- Évaluation manquante dans le dossier administratif LOLFI',
    ]);
  });
});
