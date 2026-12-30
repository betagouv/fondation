import { DateOnly } from '../../../../utils/date-only';
import { TimeOnly, timeOnlyToDate } from '../../../../utils/time-only';

export class ProcesVerbalSeance {
  private constructor(
    readonly date: DateOnly,
    readonly start: TimeOnly,
    readonly end: TimeOnly,
  ) {}

  equals(other: ProcesVerbalSeance): boolean {
    return (
      this.date.equals(other.date) &&
      ProcesVerbalSeance.timeOnlyEquals(this.start, other.start) &&
      ProcesVerbalSeance.timeOnlyEquals(this.end, other.end)
    );
  }

  scheduledOn(date: DateOnly): boolean {
    return this.date.equals(date);
  }

  startsAt(start: TimeOnly): boolean {
    return ProcesVerbalSeance.timeOnlyEquals(this.start, start);
  }

  endsAt(end: TimeOnly): boolean {
    return ProcesVerbalSeance.timeOnlyEquals(this.end, end);
  }

  private static timeOnlyEquals(a: TimeOnly, b: TimeOnly): boolean {
    return (['hours', 'minutes', 'seconds'] as const).every((prop) => a[prop] === b[prop]);
  }

  static from(props: { date: DateOnly; startTime: TimeOnly; endTime: TimeOnly }): ProcesVerbalSeance {
    if (timeOnlyToDate(props.endTime).getTime() < timeOnlyToDate(props.startTime).getTime()) {
      throw new ProcesVerbalSeanceEndingTimeBeforeStartingTime();
    }

    return new ProcesVerbalSeance(props.date, props.startTime, props.endTime);
  }
}

export class ProcesVerbalSeanceEndingTimeBeforeStartingTime extends Error {}
