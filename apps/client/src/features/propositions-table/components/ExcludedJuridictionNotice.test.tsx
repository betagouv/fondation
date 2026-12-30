import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { describe, expect, it } from 'vitest';

import type { ExcludedJuridictionConflict } from '../context/membre-excluded-juridictions';

import { ExcludedJuridictionNotice } from './ExcludedJuridictionNotice';

const LYON = "Cour d'appel de Lyon";
const NANTES = "Cour d'appel de Nantes";
const RENNES = "Cour d'appel de Rennes";

function conflict(membreName: string, juridiction: string): ExcludedJuridictionConflict {
  return {
    juridiction,
    membreId: membreName,
    membreName,
    propositionId: 'proposition-1',
    propositionNumber: 12,
  };
}

function renderNotice(conflicts: ExcludedJuridictionConflict[]) {
  return render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <ExcludedJuridictionNotice conflicts={conflicts} />
    </IntlProvider>,
  );
}

describe('ExcludedJuridictionNotice', () => {
  it('keeps the live region in the DOM when there is no conflict', () => {
    renderNotice([]);

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });

  it('gathers the rapporteurs sharing the same excluded juridiction on a single line', () => {
    renderNotice([conflict('Camille COMMUN', LYON), conflict('Sophie SIÈGE', LYON)]);

    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(
      screen.getByText(`Juridiction exclue pour Camille COMMUN et Sophie SIÈGE : ${LYON}`),
    ).toBeInTheDocument();
  });

  it('keeps one line per juridiction when they differ', () => {
    renderNotice([conflict('Camille COMMUN', LYON), conflict('Sophie SIÈGE', RENNES)]);

    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText(`Juridiction exclue pour Camille COMMUN : ${LYON}`)).toBeInTheDocument();
    expect(screen.getByText(`Juridiction exclue pour Sophie SIÈGE : ${RENNES}`)).toBeInTheDocument();
  });

  it('lists every juridiction excluded for the same rapporteur, in the plural', () => {
    renderNotice([conflict('Camille COMMUN', LYON), conflict('Camille COMMUN', RENNES)]);

    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(
      screen.getByText(`Juridictions exclues pour Camille COMMUN : ${LYON} et ${RENNES}`),
    ).toBeInTheDocument();
  });

  it('sorts the juridictions alphabetically, whatever the order they arrive in', () => {
    renderNotice([conflict('Camille COMMUN', RENNES), conflict('Camille COMMUN', LYON)]);

    expect(
      screen.getByText(`Juridictions exclues pour Camille COMMUN : ${LYON} et ${RENNES}`),
    ).toBeInTheDocument();
  });

  it('keeps a line per rapporteur when they only share part of their excluded juridictions', () => {
    renderNotice([
      conflict('Camille COMMUN', LYON),
      conflict('Camille COMMUN', RENNES),
      conflict('Sophie SIÈGE', LYON),
    ]);

    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(
      screen.getByText(`Juridictions exclues pour Camille COMMUN : ${LYON} et ${RENNES}`),
    ).toBeInTheDocument();
    expect(screen.getByText(`Juridiction exclue pour Sophie SIÈGE : ${LYON}`)).toBeInTheDocument();
  });

  it('enumerates three juridictions with a final conjunction', () => {
    renderNotice([
      conflict('Camille COMMUN', LYON),
      conflict('Camille COMMUN', RENNES),
      conflict('Camille COMMUN', NANTES),
    ]);

    expect(
      screen.getByText(`Juridictions exclues pour Camille COMMUN : ${LYON}, ${NANTES} et ${RENNES}`),
    ).toBeInTheDocument();
  });
});
