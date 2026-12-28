import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import type { CourtOfCassationVivier } from '@queries/veille-des-postes.queries';

import { CourtOfCassationViviersBanner } from './CourtOfCassationViviersBanner';

function renderBanner(viviers: CourtOfCassationVivier[]) {
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <MemoryRouter>
        <CourtOfCassationViviersBanner
          profiledPostVivierPathOf={(profiledPostId) => `/vivier/profile/${profiledPostId}`}
          vivierPathOf={(chamber) => `/vivier/${chamber ?? 'poste'}`}
          viviers={viviers}
        />
      </MemoryRouter>
    </IntlProvider>,
  );
}

const FIRST_CIVIL = { id: 'FIRST_CIVIL', label: 'Première chambre civile' } as const;
const SOCIAL = { id: 'SOCIAL', label: 'Chambre sociale' } as const;
const CRIMINAL = { id: 'CRIMINAL', label: 'Chambre criminelle' } as const;
const SDER = { id: 'sder', precision: 'directeur du SDER' };
const SRI = {
  id: 'sri',
  precision: 'chargé de mission à la première présidence, chef du service des relations internationales',
};

const sentences = () => screen.getAllByRole('paragraph').map(({ textContent }) => textContent);
const linkTo = (name: string) => screen.getByRole('link', { name }).getAttribute('href');

describe('CourtOfCassationViviersBanner', () => {
  it('counts the applications of the position and leads to its vivier', () => {
    renderBanner([{ applicationCount: 2, chamber: null, profiledPost: null }]);

    expect(sentences()).toEqual(['2 candidatures en cours pour ce poste']);
    expect(linkTo('2 candidatures en cours pour ce poste')).toBe('/vivier/poste');
  });

  it('leaves a position without application unlinked', () => {
    renderBanner([{ applicationCount: 0, chamber: null, profiledPost: null }]);

    expect(sentences()).toEqual(['Aucune candidature en cours pour ce poste']);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('says no chamber has applications without listing them', () => {
    renderBanner([
      { applicationCount: 0, chamber: FIRST_CIVIL, profiledPost: null },
      { applicationCount: 0, chamber: SOCIAL, profiledPost: null },
    ]);

    expect(sentences()).toEqual(['Aucune candidature en cours pour ce poste']);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('names the only chamber that has applications', () => {
    renderBanner([
      { applicationCount: 3, chamber: FIRST_CIVIL, profiledPost: null },
      { applicationCount: 0, chamber: SOCIAL, profiledPost: null },
    ]);

    expect(sentences()).toEqual(['3 candidatures en cours pour la première chambre civile']);
    expect(linkTo('3 candidatures en cours pour la première chambre civile')).toBe('/vivier/FIRST_CIVIL');
  });

  it('splits the count between the chambers that have applications and leads to their vivier', () => {
    renderBanner([
      { applicationCount: 2, chamber: FIRST_CIVIL, profiledPost: null },
      { applicationCount: 0, chamber: SOCIAL, profiledPost: null },
      { applicationCount: 1, chamber: CRIMINAL, profiledPost: null },
    ]);

    expect(sentences()).toEqual([
      '3 candidatures en cours dont 2 candidatures pour la première chambre civile et 1 candidature pour la chambre criminelle',
    ]);
    expect(screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['2 candidatures pour la première chambre civile', '/vivier/FIRST_CIVIL'],
      ['1 candidature pour la chambre criminelle', '/vivier/CRIMINAL'],
    ]);
  });

  it('counts a single profiled post in the sentence of the other posts', () => {
    renderBanner([
      { applicationCount: 0, chamber: null, profiledPost: null },
      { applicationCount: 2, chamber: null, profiledPost: SDER },
    ]);

    expect(sentences()).toEqual([
      'Aucune candidature en cours pour les postes non profilés et 2 candidatures en cours pour le poste profilé directeur du SDER',
    ]);
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(linkTo('2 candidatures en cours pour le poste profilé directeur du SDER')).toBe(
      '/vivier/profile/sder',
    );
  });

  it('gives each of several profiled posts its own line', () => {
    renderBanner([
      { applicationCount: 1, chamber: null, profiledPost: null },
      { applicationCount: 1, chamber: null, profiledPost: SRI },
      { applicationCount: 1, chamber: null, profiledPost: SDER },
    ]);

    expect(sentences()).toEqual([
      '1 candidature en cours pour les postes non profilés',
      `1 candidature en cours pour le poste profilé ${SRI.precision}`,
      '1 candidature en cours pour le poste profilé directeur du SDER',
    ]);
    expect(linkTo('1 candidature en cours pour les postes non profilés')).toBe('/vivier/poste');
    expect(linkTo(`1 candidature en cours pour le poste profilé ${SRI.precision}`)).toBe(
      '/vivier/profile/sri',
    );
  });

  it('keeps a profiled post apart from the chambers', () => {
    renderBanner([
      { applicationCount: 2, chamber: FIRST_CIVIL, profiledPost: null },
      { applicationCount: 1, chamber: CRIMINAL, profiledPost: null },
      { applicationCount: 1, chamber: null, profiledPost: SDER },
    ]);

    expect(sentences()).toEqual([
      '3 candidatures en cours pour les postes non profilés dont 2 candidatures pour la première chambre civile et 1 candidature pour la chambre criminelle',
      '1 candidature en cours pour le poste profilé directeur du SDER',
    ]);
  });

  it('keeps a profiled post apart from the only chamber that has applications', () => {
    renderBanner([
      { applicationCount: 2, chamber: FIRST_CIVIL, profiledPost: null },
      { applicationCount: 1, chamber: null, profiledPost: SDER },
    ]);

    expect(sentences()).toEqual([
      '2 candidatures en cours pour les postes non profilés de la première chambre civile',
      '1 candidature en cours pour le poste profilé directeur du SDER',
    ]);
  });
});
