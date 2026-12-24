import { DateOnly } from '../../../../utils/date-only';
import { makeId } from '../../../../utils/id';

import {
  OfficialReportOrdreDuJour,
  OfficialReportOrdreDuJourAlreadyReported,
} from './official-report-ordre-du-jour';

describe('OfficialReportOrdreDuJour', () => {
  it('should prevent creating an ordre du jour, when already reported', () => {
    expect(() => {
      OfficialReportOrdreDuJour.from({
        ignoreOfficialReportId: makeId('OfficialReportId', 'or-2'),
        ordreDuJour: {
          date: new DateOnly(2026, 3, 1),
          formation: 'SIEGE',
          id: 'ordreDuJour-1',
          officialReportId: 'or-1',
          session: { date: new DateOnly(2026, 2, 20), id: 'session-1' },
        },
      });
    }).toThrow(new OfficialReportOrdreDuJourAlreadyReported('ordreDuJour-1'));
  });

  it('should allow creating an ordre du jour', () => {
    const ordreDuJour = OfficialReportOrdreDuJour.from({
      ignoreOfficialReportId: makeId('OfficialReportId', 'or-1'),
      ordreDuJour: {
        date: new DateOnly(2026, 3, 1),
        formation: 'SIEGE',
        id: 'ordreDuJour-1',
        officialReportId: 'or-1',
        session: { date: new DateOnly(2026, 2, 20), id: 'session-1' },
      },
    });

    expect(ordreDuJour).toBeInstanceOf(OfficialReportOrdreDuJour);
  });
});
