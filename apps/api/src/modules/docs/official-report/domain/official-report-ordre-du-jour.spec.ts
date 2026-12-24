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
          id: 'ordreDuJour-1',
          formation: 'SIEGE',
          officialReportId: 'or-1',
          date: new DateOnly(2026, 3, 1),
          session: { id: 'session-1', date: new DateOnly(2026, 2, 20) },
        },
      });
    }).toThrow(new OfficialReportOrdreDuJourAlreadyReported('ordreDuJour-1'));
  });

  it('should allow creating an ordre du jour', () => {
    const ordreDuJour = OfficialReportOrdreDuJour.from({
      ignoreOfficialReportId: makeId('OfficialReportId', 'or-1'),
      ordreDuJour: {
        id: 'ordreDuJour-1',
        formation: 'SIEGE',
        officialReportId: 'or-1',
        date: new DateOnly(2026, 3, 1),
        session: { id: 'session-1', date: new DateOnly(2026, 2, 20) },
      },
    });

    expect(ordreDuJour).toBeInstanceOf(OfficialReportOrdreDuJour);
  });
});
