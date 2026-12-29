import { DateOnly } from '../../../../utils/date-only';
import { makeId } from '../../../../utils/id';

import {
  ProcesVerbalOrdreDuJour,
  ProcesVerbalOrdreDuJourAlreadyReported,
} from './proces-verbal-ordre-du-jour';

describe('ProcesVerbalOrdreDuJour', () => {
  it('should prevent creating an ordre du jour, when already reported', () => {
    expect(() => {
      ProcesVerbalOrdreDuJour.from({
        ignoreProcesVerbalId: makeId('ProcesVerbalId', 'or-2'),
        ordreDuJour: {
          date: new DateOnly(2026, 3, 1),
          formation: 'SIEGE',
          id: 'ordreDuJour-1',
          procesVerbalId: 'or-1',
          session: { date: new DateOnly(2026, 2, 20), id: 'session-1' },
        },
      });
    }).toThrow(new ProcesVerbalOrdreDuJourAlreadyReported('ordreDuJour-1'));
  });

  it('should allow creating an ordre du jour', () => {
    const ordreDuJour = ProcesVerbalOrdreDuJour.from({
      ignoreProcesVerbalId: makeId('ProcesVerbalId', 'or-1'),
      ordreDuJour: {
        date: new DateOnly(2026, 3, 1),
        formation: 'SIEGE',
        id: 'ordreDuJour-1',
        procesVerbalId: 'or-1',
        session: { date: new DateOnly(2026, 2, 20), id: 'session-1' },
      },
    });

    expect(ordreDuJour).toBeInstanceOf(ProcesVerbalOrdreDuJour);
  });
});
