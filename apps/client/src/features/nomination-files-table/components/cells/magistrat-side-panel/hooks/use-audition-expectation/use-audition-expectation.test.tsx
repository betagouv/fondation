import { renderHook } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import {
  makeSessionNominationFile,
  type NominationFileOverrides,
} from '@/test-utils/factories/session-nomination-file.factory';
import type { SessionNominationFile } from '@queries/nomination-sessions.queries';

import { useAuditionExpectation } from './use-audition-expectation.hook';

const SG_ROUTE = '/secretariat-general/gds/session/session-1';
const MEMBRE_ROUTE = '/transparences/pouvoir-de-proposition-du-garde-des-sceaux/sessions/session-1';

const SCHEDULED = { day: 15, month: 6, year: 2029 };
const AUDITIONED = {
  auditionRequired: true,
  auditionRequirement: 'POSITION',
  expectedRapporteursCount: 2,
} as const;

const RAPPORTEURS: SessionNominationFile['rapporteurs'] = [
  { firstName: 'Rachel', id: 'user-1', lastName: 'Bernard' },
  { firstName: 'Antoine', id: 'user-2', lastName: 'Roche' },
];

function renderExpectation(
  nominationFile: NominationFileOverrides,
  options: { route?: string; selectedRapporteursCount?: number } = {},
) {
  const { route = SG_ROUTE, selectedRapporteursCount } = options;

  return renderHook(
    () => useAuditionExpectation(makeSessionNominationFile(nominationFile), { selectedRapporteursCount }),
    {
      wrapper: ({ children }) => (
        <IntlProvider defaultLocale="fr" locale="fr">
          <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
        </IntlProvider>
      ),
    },
  ).result.current;
}

describe('useAuditionExpectation', () => {
  it('announces both the audition and the missing rapporteurs to the secretariat', () => {
    expect(renderExpectation({ ...AUDITIONED, rapporteurs: RAPPORTEURS.slice(0, 1) })).toEqual({
      auditionAnnounced: false,
      auditionMissing: true,
      labels: ['Une audition est à prévoir pour ce poste', '2 rapporteurs sont attendus pour ce poste'],
      rapporteursMissing: true,
    });
  });

  it('announces the missing rapporteurs once the audition is scheduled', () => {
    expect(renderExpectation({ ...AUDITIONED, auditionDate: SCHEDULED, rapporteurs: [] })).toEqual({
      auditionAnnounced: false,
      auditionMissing: false,
      labels: ['2 rapporteurs sont attendus pour ce poste'],
      rapporteursMissing: true,
    });
  });

  it('tells a membre an audition will be scheduled, without asking them to schedule it', () => {
    expect(
      renderExpectation({ ...AUDITIONED, rapporteurs: RAPPORTEURS.slice(0, 1) }, { route: MEMBRE_ROUTE }),
    ).toEqual({
      auditionAnnounced: true,
      auditionMissing: true,
      labels: [],
      rapporteursMissing: true,
    });
  });

  it('announces nothing once the audition is scheduled and both rapporteurs are affected', () => {
    expect(renderExpectation({ ...AUDITIONED, auditionDate: SCHEDULED, rapporteurs: RAPPORTEURS })).toEqual({
      auditionAnnounced: false,
      auditionMissing: false,
      labels: [],
      rapporteursMissing: false,
    });
  });

  it('announces nothing on a file that no longer accepts an audition nor an affectation', () => {
    expect(
      renderExpectation({
        ...AUDITIONED,
        canScheduleAudition: false,
        canUpdate: false,
        rapporteurs: RAPPORTEURS.slice(0, 1),
      }),
    ).toEqual({ auditionAnnounced: false, auditionMissing: false, labels: [], rapporteursMissing: false });
  });

  it('does not credit the position with an audition the secretariat added', () => {
    expect(renderExpectation({ auditionRequired: true, auditionRequirement: 'SECRETARIAT' }).labels).toEqual([
      'Magistrat à convoquer en audition',
    ]);
  });

  it('follows the rapporteurs being selected rather than the affected ones', () => {
    expect(renderExpectation({ ...AUDITIONED, rapporteurs: [] }, { selectedRapporteursCount: 2 })).toEqual({
      auditionAnnounced: false,
      auditionMissing: true,
      labels: ['Une audition est à prévoir pour ce poste'],
      rapporteursMissing: false,
    });
  });
});
