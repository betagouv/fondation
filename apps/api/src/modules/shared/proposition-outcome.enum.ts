import { assertNever } from '../../utils/assert-never';
import { isDefined } from '../../utils/is-defined';

import { FormationEnum } from './formation.enum';
import { isSecretariat, type RoleEnum } from './role.enum';

const PROPOSITION_OUTCOMES = [
  'VALIDATED',
  'NON_VALIDATED',
  'SUSPENDED',
  'REMOVED',
  'WITHDRAWN',
  'WAITING_DSJ',
] as const;

export type PropositionOutcomeEnum = (typeof PROPOSITION_OUTCOMES)[number];

const PROPOSITION_OUTCOME_STATUSES = ['FINAL', 'PENDING'] as const;

export type PropositionOutcomeStatus = (typeof PROPOSITION_OUTCOME_STATUSES)[number];

const NON_FINAL_OUTCOMES = ['SUSPENDED', 'WAITING_DSJ'] as const satisfies readonly PropositionOutcomeEnum[];

export type NonFinalPropositionOutcomeEnum = (typeof NON_FINAL_OUTCOMES)[number];

export type FinalPropositionOutcomeEnum = Exclude<PropositionOutcomeEnum, NonFinalPropositionOutcomeEnum>;

const FINAL_OUTCOMES = Object.freeze(
  PROPOSITION_OUTCOMES.filter(
    (x): x is FinalPropositionOutcomeEnum =>
      !(NON_FINAL_OUTCOMES as readonly PropositionOutcomeEnum[]).includes(x),
  ),
);

const OUTCOMES_IN_SELECTION_ORDER = Object.freeze(
  Object.values({
    VALIDATED: 'VALIDATED',
    NON_VALIDATED: 'NON_VALIDATED',
    SUSPENDED: 'SUSPENDED',
    WAITING_DSJ: 'WAITING_DSJ',
    WITHDRAWN: 'WITHDRAWN',
    REMOVED: 'REMOVED',
  } satisfies { [K in PropositionOutcomeEnum]: K }),
);

export type SelectablePropositionOutcome = {
  commentRequired: boolean;
  label: string;
  value: PropositionOutcomeEnum;
};

export class PropositionOutcome {
  /** @internal exposed for DTOs definitions  */
  static readonly enum = PROPOSITION_OUTCOMES;

  /** @internal exposed for DTOs definitions  */
  static readonly statuses = PROPOSITION_OUTCOME_STATUSES;

  static finalOutcomes(): FinalPropositionOutcomeEnum[] {
    return [...FINAL_OUTCOMES];
  }

  static nonFinalOutcomes(): NonFinalPropositionOutcomeEnum[] {
    return [...NON_FINAL_OUTCOMES];
  }

  static statusOf(outcome: PropositionOutcomeEnum): PropositionOutcomeStatus {
    return (FINAL_OUTCOMES as readonly PropositionOutcomeEnum[]).includes(outcome) ? 'FINAL' : 'PENDING';
  }

  static isFinal(outcome: PropositionOutcomeEnum | null): boolean {
    return outcome !== null && PropositionOutcome.statusOf(outcome) === 'FINAL';
  }

  static allowsAudition(outcome: PropositionOutcomeEnum | null): boolean {
    return outcome === null || PropositionOutcome.statusOf(outcome) === 'PENDING';
  }

  static commentRequired(outcome: PropositionOutcomeEnum): boolean {
    return outcome === 'NON_VALIDATED';
  }

  static commentSeenBy(props: { comment: string | null; role: RoleEnum }): string | null {
    return isSecretariat(props.role) ? props.comment : null;
  }

  static selectableOutcomes(formation: FormationEnum): SelectablePropositionOutcome[] {
    return OUTCOMES_IN_SELECTION_ORDER.map((value) => ({
      commentRequired: PropositionOutcome.commentRequired(value),
      label: propositionOutcomeLabel({ formation, outcome: value }),
      value,
    }));
  }

  private constructor(
    readonly outcome: PropositionOutcomeEnum,
    readonly comment: string | null,
  ) {}

  static from(props: { comment: string | null; outcome: string }): PropositionOutcome {
    const outcome = this.assertIsPropositionOutcome(props.outcome);
    const comment = this.assertRequiredComment({
      comment: props.comment,
      outcome,
    });

    return new PropositionOutcome(outcome, comment);
  }

  private static assertIsPropositionOutcome(value: any): PropositionOutcomeEnum {
    if (!PROPOSITION_OUTCOMES.includes(value)) {
      throw new UnknownPropositionOutcome(value);
    }

    return value;
  }

  private static assertRequiredComment(props: {
    comment: string | null;
    outcome: PropositionOutcomeEnum;
  }): string | null {
    const comment = props.comment?.trim() || null;
    if (PropositionOutcome.commentRequired(props.outcome) && !isDefined(comment)) {
      throw new PropositionOutcomeRequiresComment(props.outcome);
    }

    return comment;
  }
}

export class UnknownPropositionOutcome extends Error {
  constructor(readonly outcome: string) {
    super();
  }
}

export class PropositionOutcomeRequiresComment extends Error {
  constructor(readonly outcome: PropositionOutcomeEnum) {
    super();
  }
}

export function propositionOutcomeLabel(props: {
  formation: FormationEnum;
  outcome: PropositionOutcomeEnum;
}): string {
  switch (props.outcome) {
    case 'VALIDATED': {
      switch (props.formation) {
        case 'PARQUET':
          return 'avis favorable';
        case 'SIEGE':
          return 'avis conforme';
        default:
          return assertNever(props.formation);
      }
    }

    case 'NON_VALIDATED': {
      switch (props.formation) {
        case 'PARQUET':
          return 'avis défavorable';
        case 'SIEGE':
          return 'avis non conforme';
        default:
          return assertNever(props.formation);
      }
    }

    case 'SUSPENDED':
      return 'sursis à statuer';

    case 'REMOVED':
      return 'retrait';

    case 'WITHDRAWN':
      return 'retrait (désistement)';

    case 'WAITING_DSJ':
      return 'en attente complément DSJ';

    default:
      return assertNever(props.outcome);
  }
}
