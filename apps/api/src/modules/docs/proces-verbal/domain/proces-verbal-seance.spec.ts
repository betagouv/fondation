import { DateOnly } from '../../../../utils/date-only';

import { ProcesVerbalSeance, ProcesVerbalSeanceEndingTimeBeforeStartingTime } from './proces-verbal-seance';

describe('ProcesVerbalSeance', () => {
  it('should prevent creating a session with ending time before starting time', () => {
    expect(() =>
      ProcesVerbalSeance.from({
        date: DateOnly.fromJson({ year: 2026, month: 4, day: 10 }),
        startTime: { hours: 18, minutes: 10, seconds: 0 },
        endTime: { hours: 18, minutes: 0, seconds: 0 },
      }),
    ).toThrow(ProcesVerbalSeanceEndingTimeBeforeStartingTime);
  });

  it('should compare two séances', () => {
    const seance1 = ProcesVerbalSeance.from({
      date: DateOnly.fromJson({ year: 2026, month: 4, day: 10 }),
      startTime: { hours: 18, minutes: 0, seconds: 0 },
      endTime: { hours: 18, minutes: 10, seconds: 0 },
    });

    const seance2 = ProcesVerbalSeance.from({
      date: DateOnly.fromJson({ year: 2026, month: 4, day: 10 }),
      startTime: { hours: 18, minutes: 0, seconds: 0 },
      endTime: { hours: 18, minutes: 10, seconds: 0 },
    });

    expect(seance1.equals(seance2)).toBe(true);
  });

  it('should compare two séances, and be false, when the date is different', () => {
    const seance1 = ProcesVerbalSeance.from({
      date: DateOnly.fromJson({ year: 2026, month: 4, day: 10 }),
      startTime: { hours: 18, minutes: 0, seconds: 0 },
      endTime: { hours: 18, minutes: 10, seconds: 0 },
    });

    const seance2 = ProcesVerbalSeance.from({
      date: DateOnly.fromJson({ year: 2026, month: 4, day: 11 }),
      startTime: { hours: 18, minutes: 0, seconds: 0 },
      endTime: { hours: 18, minutes: 10, seconds: 0 },
    });

    expect(seance1.equals(seance2)).toBe(false);
  });

  it('should compare two séances, and be false, when the starting time is different', () => {
    const seance1 = ProcesVerbalSeance.from({
      date: DateOnly.fromJson({ year: 2026, month: 4, day: 10 }),
      startTime: { hours: 18, minutes: 0, seconds: 0 },
      endTime: { hours: 18, minutes: 10, seconds: 0 },
    });

    const seance2 = ProcesVerbalSeance.from({
      date: DateOnly.fromJson({ year: 2026, month: 4, day: 10 }),
      startTime: { hours: 17, minutes: 0, seconds: 0 },
      endTime: { hours: 18, minutes: 10, seconds: 0 },
    });

    expect(seance1.equals(seance2)).toBe(false);
  });

  it('should compare two séances, and be false, when the ending time is different', () => {
    const seance1 = ProcesVerbalSeance.from({
      date: DateOnly.fromJson({ year: 2026, month: 4, day: 10 }),
      startTime: { hours: 18, minutes: 0, seconds: 0 },
      endTime: { hours: 18, minutes: 10, seconds: 0 },
    });

    const seance2 = ProcesVerbalSeance.from({
      date: DateOnly.fromJson({ year: 2026, month: 4, day: 10 }),
      startTime: { hours: 18, minutes: 0, seconds: 0 },
      endTime: { hours: 18, minutes: 20, seconds: 0 },
    });

    expect(seance1.equals(seance2)).toBe(false);
  });

  it('should query the ending time', () => {
    const seance = ProcesVerbalSeance.from({
      date: DateOnly.fromJson({ year: 2026, month: 4, day: 10 }),
      startTime: { hours: 18, minutes: 0, seconds: 0 },
      endTime: { hours: 18, minutes: 10, seconds: 0 },
    });

    expect(seance.endsAt({ hours: 18, minutes: 10, seconds: 0 })).toBe(true);
    expect(seance.endsAt({ hours: 18, minutes: 10, seconds: 10 })).toBe(false);
  });
});
