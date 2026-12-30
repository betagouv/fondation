import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import type { CourDeCassationVivier } from '@queries/veille-des-postes.queries';

import { CourDeCassationViviersBanner } from './CourDeCassationViviersBanner';

function renderBanner(viviers: CourDeCassationVivier[]) {
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <MemoryRouter>
        <CourDeCassationViviersBanner
          posteProfileVivierPathOf={(posteProfileId) => `/vivier/profile/${posteProfileId}`}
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

describe('CourDeCassationViviersBanner', () => {
  it('counts the candidatures of the fonction and leads to its vivier', () => {
    renderBanner([{ candidatureCount: 2, chamber: null, posteProfile: null }]);

    expect(sentences()).toEqual(['2 candidatures en cours pour ce poste']);
    expect(linkTo('2 candidatures en cours pour ce poste')).toBe('/vivier/poste');
  });

  it('leaves a fonction without candidature unlinked', () => {
    renderBanner([{ candidatureCount: 0, chamber: null, posteProfile: null }]);

    expect(sentences()).toEqual(['Aucune candidature en cours pour ce poste']);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('says no chamber has candidatures without listing them', () => {
    renderBanner([
      { candidatureCount: 0, chamber: FIRST_CIVIL, posteProfile: null },
      { candidatureCount: 0, chamber: SOCIAL, posteProfile: null },
    ]);

    expect(sentences()).toEqual(['Aucune candidature en cours pour ce poste']);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('names the only chamber that has candidatures', () => {
    renderBanner([
      { candidatureCount: 3, chamber: FIRST_CIVIL, posteProfile: null },
      { candidatureCount: 0, chamber: SOCIAL, posteProfile: null },
    ]);

    expect(sentences()).toEqual(['3 candidatures en cours pour la première chambre civile']);
    expect(linkTo('3 candidatures en cours pour la première chambre civile')).toBe('/vivier/FIRST_CIVIL');
  });

  it('splits the count between the chambers that have candidatures and leads to their vivier', () => {
    renderBanner([
      { candidatureCount: 2, chamber: FIRST_CIVIL, posteProfile: null },
      { candidatureCount: 0, chamber: SOCIAL, posteProfile: null },
      { candidatureCount: 1, chamber: CRIMINAL, posteProfile: null },
    ]);

    expect(sentences()).toEqual([
      '3 candidatures en cours dont 2 candidatures pour la première chambre civile et 1 candidature pour la chambre criminelle',
    ]);
    expect(screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['2 candidatures pour la première chambre civile', '/vivier/FIRST_CIVIL'],
      ['1 candidature pour la chambre criminelle', '/vivier/CRIMINAL'],
    ]);
  });

  it('counts a single profiled poste in the sentence of the other postes', () => {
    renderBanner([
      { candidatureCount: 0, chamber: null, posteProfile: null },
      { candidatureCount: 2, chamber: null, posteProfile: SDER },
    ]);

    expect(sentences()).toEqual([
      'Aucune candidature en cours pour les postes non profilés et 2 candidatures en cours pour le poste profilé directeur du SDER',
    ]);
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(linkTo('2 candidatures en cours pour le poste profilé directeur du SDER')).toBe(
      '/vivier/profile/sder',
    );
  });

  it('gives each of several profiled postes its own line', () => {
    renderBanner([
      { candidatureCount: 1, chamber: null, posteProfile: null },
      { candidatureCount: 1, chamber: null, posteProfile: SRI },
      { candidatureCount: 1, chamber: null, posteProfile: SDER },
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

  it('keeps a profiled poste apart from the chambers', () => {
    renderBanner([
      { candidatureCount: 2, chamber: FIRST_CIVIL, posteProfile: null },
      { candidatureCount: 1, chamber: CRIMINAL, posteProfile: null },
      { candidatureCount: 1, chamber: null, posteProfile: SDER },
    ]);

    expect(sentences()).toEqual([
      '3 candidatures en cours pour les postes non profilés dont 2 candidatures pour la première chambre civile et 1 candidature pour la chambre criminelle',
      '1 candidature en cours pour le poste profilé directeur du SDER',
    ]);
  });

  it('keeps a profiled poste apart from the only chamber that has candidatures', () => {
    renderBanner([
      { candidatureCount: 2, chamber: FIRST_CIVIL, posteProfile: null },
      { candidatureCount: 1, chamber: null, posteProfile: SDER },
    ]);

    expect(sentences()).toEqual([
      '2 candidatures en cours pour les postes non profilés de la première chambre civile',
      '1 candidature en cours pour le poste profilé directeur du SDER',
    ]);
  });
});
