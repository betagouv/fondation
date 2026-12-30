import { type AuditionSchedule, auditionScheduleKey } from '../../../../utils/audition-schedule';

import type { Publishable } from './publication';

type PropositionAudition = { audition: AuditionSchedule | null; requested: boolean | null };

export class PublishableAuditions implements Publishable<PublishableAuditions> {
  private constructor(
    readonly propositions: ReadonlyMap<string, PropositionAudition>,
    readonly observants: ReadonlyMap<string, AuditionSchedule>,
  ) {}

  static from(props: {
    observants: ReadonlyMap<string, AuditionSchedule>;
    propositions: ReadonlyMap<string, PropositionAudition>;
  }): PublishableAuditions {
    return new PublishableAuditions(props.propositions, props.observants);
  }

  // the membres see an audition request right away: only the dates wait for a publication
  equals(other: PublishableAuditions): boolean {
    return (
      sameEntries(scheduled(this.propositions), scheduled(other.propositions), auditionScheduleKey) &&
      sameEntries(this.observants, other.observants, auditionScheduleKey)
    );
  }

  waitsForAFirstPublication(): boolean {
    return scheduled(this.propositions).size > 0 || this.observants.size > 0;
  }
}

function scheduled(propositions: ReadonlyMap<string, PropositionAudition>): Map<string, AuditionSchedule> {
  return new Map(
    [...propositions].flatMap(([id, { audition }]) => (audition ? [[id, audition] as const] : [])),
  );
}

function sameEntries<T>(a: ReadonlyMap<string, T>, b: ReadonlyMap<string, T>, keyOf: (value: T) => string) {
  if (a.size !== b.size) return false;

  return [...a].every(([id, value]) => {
    const other = b.get(id);
    return other !== undefined && keyOf(other) === keyOf(value);
  });
}
