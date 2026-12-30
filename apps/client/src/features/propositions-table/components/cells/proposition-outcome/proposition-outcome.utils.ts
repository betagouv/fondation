import type { SessionOutcome } from '@/features/propositions-table/context/propositions-table.context';
import type { PropositionOutcomeEnum } from '@/shared/enums/proposition-outcome.enum';

export function outcomeRequiresComment(
  outcomes: readonly SessionOutcome[],
  outcome: PropositionOutcomeEnum | null,
): boolean {
  return outcomes.some(({ value, commentRequired }) => value === outcome && commentRequired);
}

export function sessionOutcomeLabel(
  outcomes: readonly SessionOutcome[],
  outcome: PropositionOutcomeEnum,
): string | undefined {
  return outcomes.find(({ value }) => value === outcome)?.label;
}
