import type { DateOnly } from '../../../utils/date-only';
import type { TimeOnly } from '../../../utils/time-only';

export class ObservantAuditionScheduled {
  constructor(
    readonly sessionId: string,
    readonly magistratId: string,
    readonly auditionDateTime: { date: DateOnly; time: TimeOnly },
    readonly userId: string,
    readonly impersonatorId: string | null,
  ) {}
}

export class ObservantAuditionUnscheduled {
  constructor(
    readonly sessionId: string,
    readonly magistratId: string,
    readonly userId: string,
    readonly impersonatorId: string | null,
  ) {}
}

export type ObservantAuditionEvent = ObservantAuditionScheduled | ObservantAuditionUnscheduled;

export const UNSCHEDULABLE_REASONS = ['FINAL_OUTCOME', 'LOCKED', 'NOT_IN_PROGRESS'] as const;
export type UnschedulableReason = (typeof UNSCHEDULABLE_REASONS)[number];

export class CannotScheduleObservantAudition extends Error {
  constructor(
    readonly magistratId: string,
    readonly reason: UnschedulableReason,
  ) {
    super();
  }
}

type ObservedProposition = { allowsAudition: boolean; isLocked: boolean };

// an observant is heard once per session, whatever the number of observations they made in it,
// as long as one of the propositions they observed is still being processed
export class ObservantAudition {
  readonly #messages: ObservantAuditionEvent[] = [];

  private constructor(
    readonly sessionId: string,
    readonly magistratId: string,
    private readonly observedPropositions: readonly ObservedProposition[],
  ) {}

  get messages(): readonly ObservantAuditionEvent[] {
    return this.#messages;
  }

  static from(props: {
    magistratId: string;
    observedPropositions: readonly ObservedProposition[];
    sessionId: string;
  }): ObservantAudition {
    return new ObservantAudition(props.sessionId, props.magistratId, props.observedPropositions);
  }

  static unschedulableReason(propositions: readonly ObservedProposition[]): UnschedulableReason | null {
    if (propositions.some((proposition) => proposition.allowsAudition && !proposition.isLocked)) return null;
    if (propositions.every((proposition) => proposition.isLocked)) return 'LOCKED';
    if (propositions.every((proposition) => !proposition.allowsAudition)) return 'FINAL_OUTCOME';
    return 'NOT_IN_PROGRESS';
  }

  schedule(command: {
    auditionDateTime: { date: DateOnly; time: TimeOnly };
    impersonatorId: string | null;
    userId: string;
  }): void {
    const reason = ObservantAudition.unschedulableReason(this.observedPropositions);
    if (reason) throw new CannotScheduleObservantAudition(this.magistratId, reason);

    this.#messages.push(
      new ObservantAuditionScheduled(
        this.sessionId,
        this.magistratId,
        command.auditionDateTime,
        command.userId,
        command.impersonatorId,
      ),
    );
  }

  unschedule(command: { impersonatorId: string | null; userId: string }): void {
    this.#messages.push(
      new ObservantAuditionUnscheduled(
        this.sessionId,
        this.magistratId,
        command.userId,
        command.impersonatorId,
      ),
    );
  }
}
