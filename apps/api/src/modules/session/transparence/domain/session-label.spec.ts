import { DateOnly } from '../../../../utils/date-only';
import { FormationEnum } from '../../../shared/formation.enum';

import { sessionExportContext, sessionLabel } from './session-label';

describe('sessionLabel', () => {
  it('designates a session by its date and its name', () => {
    expect(sessionLabel({ date: new DateOnly(2026, 3, 2), name: 'Transparence du 2 mars 2026' })).toBe(
      'T 02/03/2026 (Transparence du 2 mars 2026)',
    );
  });
});

describe('sessionExportContext', () => {
  it('tells apart two sessions of the same name by their formation and their date', () => {
    expect(
      sessionExportContext({
        date: new DateOnly(2026, 3, 2),
        formation: FormationEnum.SIEGE,
        name: "Transparence d'été",
      }),
    ).toBe("Transparence d'été · Siège · 02/03/2026");
  });
});
