import { DateOnly } from '../../../../utils/date-only';
import { TimeOnly, timeOnlyToDate } from '../../../../utils/time-only';

export class ProcesVerbalSessionMeeting {
  private constructor(
    readonly date: DateOnly,
    readonly start: TimeOnly,
    readonly end: TimeOnly,
  ) {}

  equals(other: ProcesVerbalSessionMeeting): boolean {
    return (
      this.date.equals(other.date) &&
      ProcesVerbalSessionMeeting.timeOnlyEquals(this.start, other.start) &&
      ProcesVerbalSessionMeeting.timeOnlyEquals(this.end, other.end)
    );
  }

  scheduledOn(date: DateOnly): boolean {
    return this.date.equals(date);
  }

  startsAt(start: TimeOnly): boolean {
    return ProcesVerbalSessionMeeting.timeOnlyEquals(this.start, start);
  }

  endsAt(end: TimeOnly): boolean {
    return ProcesVerbalSessionMeeting.timeOnlyEquals(this.end, end);
  }

  private static timeOnlyEquals(a: TimeOnly, b: TimeOnly): boolean {
    return (['hours', 'minutes', 'seconds'] as const).every((prop) => a[prop] === b[prop]);
  }

  static from(props: { date: DateOnly; startTime: TimeOnly; endTime: TimeOnly }): ProcesVerbalSessionMeeting {
    if (timeOnlyToDate(props.endTime).getTime() < timeOnlyToDate(props.startTime).getTime()) {
      throw new ProcesVerbalMeetingSessionEndingTimeBeforeStartingTime();
    }

    return new ProcesVerbalSessionMeeting(props.date, props.startTime, props.endTime);
  }
}

export class ProcesVerbalMeetingSessionEndingTimeBeforeStartingTime extends Error {}
