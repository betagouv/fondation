import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import { NewOfficialReportButton } from './NewOfficialReportButton';
import type { OrdreDuJourDocument } from './session-document-groups';

const ORDRE_DU_JOUR: OrdreDuJourDocument = {
  createdAt: '2028-03-10T09:00:00.000Z',
  createdBy: null,
  draftChangesBy: null,
  draftUpdate: null,
  id: 'ordreDuJour-1',
  meetingDate: { day: 12, month: 3, year: 2028 },
  name: 'Ordre du jour du 12 mars 2028',
  officialReportId: null,
  officialReportReadiness: { status: 'READY' },
  outdated: false,
  presentation: { status: 'TO_PRESENT' },
  presentationPlans: [],
  status: 'VALIDATED',
  type: 'ordreDuJour',
  validatedAt: '2028-03-10T11:00:00.000Z',
  validatedBy: null,
};

function renderButton(readiness: OrdreDuJourDocument['officialReportReadiness']) {
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <MemoryRouter>
        <NewOfficialReportButton
          ordreDuJour={{ ...ORDRE_DU_JOUR, officialReportReadiness: readiness }}
          sessionId="session-1"
        />
      </MemoryRouter>
    </IntlProvider>,
  );
}

describe('NewOfficialReportButton', () => {
  it('should lead to the official report form when the ordre du jour is ready', () => {
    renderButton({ status: 'READY' });

    expect(screen.getByRole('link', { name: 'Générer un procès-verbal' })).toHaveAttribute(
      'href',
      '/secretariat-general/gds/session/session-1/docs/pv',
    );
  });

  it('should tell what the ordre du jour lacks', () => {
    renderButton({
      filesWithoutOutcome: 2,
      filesWithoutRapporteur: 1,
      filesWithUnpublishedRapporteur: 0,
      status: 'INCOMPLETE',
    });

    expect(screen.getByRole('button', { name: /Générer un procès-verbal/ })).toBeDisabled();
    expect(
      screen.getByText(
        "Pour générer le procès-verbal, il reste à renseigner l'issue de 2 propositions et affecter un rapporteur à 1 proposition",
      ),
    ).toBeInTheDocument();
  });

  it('should ask to publish a transparence never published', () => {
    renderButton({ status: 'NEVER_PUBLISHED' });

    expect(
      screen.getByText("Vous devez publier la transparence aux membres dans l'onglet Propositions"),
    ).toBeInTheDocument();
  });
});
