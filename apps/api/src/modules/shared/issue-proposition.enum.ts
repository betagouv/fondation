import { assertNever } from '../../utils/assert-never';
import { isDefined } from '../../utils/is-defined';

import { FormationEnum } from './formation.enum';
import { isSecretariat, type RoleEnum } from './role.enum';

const ISSUES_PROPOSITION = [
  'AVIS_CONFORME_OU_FAVORABLE',
  'AVIS_NON_CONFORME_OU_DEFAVORABLE',
  'SURSIS_A_STATUER',
  'RETRAIT',
  'DESISTEMENT',
  'ATTENTE_COMPLEMENT_DSJ',
] as const;

export type IssuePropositionEnum = (typeof ISSUES_PROPOSITION)[number];

const ISSUE_PROPOSITION_STATUSES = ['FINAL', 'PENDING'] as const;

export type IssuePropositionStatus = (typeof ISSUE_PROPOSITION_STATUSES)[number];

const NON_FINAL_ISSUES = [
  'SURSIS_A_STATUER',
  'ATTENTE_COMPLEMENT_DSJ',
] as const satisfies readonly IssuePropositionEnum[];

export type NonFinalIssuePropositionEnum = (typeof NON_FINAL_ISSUES)[number];

export type FinalIssuePropositionEnum = Exclude<IssuePropositionEnum, NonFinalIssuePropositionEnum>;

const FINAL_ISSUES = Object.freeze(
  ISSUES_PROPOSITION.filter(
    (x): x is FinalIssuePropositionEnum => !(NON_FINAL_ISSUES as readonly IssuePropositionEnum[]).includes(x),
  ),
);

const ISSUES_IN_SELECTION_ORDER = Object.freeze(
  // oxlint-disable-next-line sort-keys -- the order of the choice lists
  Object.values({
    AVIS_CONFORME_OU_FAVORABLE: 'AVIS_CONFORME_OU_FAVORABLE',
    AVIS_NON_CONFORME_OU_DEFAVORABLE: 'AVIS_NON_CONFORME_OU_DEFAVORABLE',
    SURSIS_A_STATUER: 'SURSIS_A_STATUER',
    ATTENTE_COMPLEMENT_DSJ: 'ATTENTE_COMPLEMENT_DSJ',
    DESISTEMENT: 'DESISTEMENT',
    RETRAIT: 'RETRAIT',
  } satisfies { [K in IssuePropositionEnum]: K }),
);

export type SelectableIssueProposition = {
  commentRequired: boolean;
  label: string;
  value: IssuePropositionEnum;
};

export class IssueProposition {
  /** @internal exposed for DTOs definitions  */
  static readonly enum = ISSUES_PROPOSITION;

  /** @internal exposed for DTOs definitions  */
  static readonly statuses = ISSUE_PROPOSITION_STATUSES;

  static finalIssues(): FinalIssuePropositionEnum[] {
    return [...FINAL_ISSUES];
  }

  static nonFinalIssues(): NonFinalIssuePropositionEnum[] {
    return [...NON_FINAL_ISSUES];
  }

  static statusOf(issue: IssuePropositionEnum): IssuePropositionStatus {
    return (FINAL_ISSUES as readonly IssuePropositionEnum[]).includes(issue) ? 'FINAL' : 'PENDING';
  }

  static isFinal(issue: IssuePropositionEnum | null): boolean {
    return issue !== null && IssueProposition.statusOf(issue) === 'FINAL';
  }

  static allowsAudition(issue: IssuePropositionEnum | null): boolean {
    return issue === null || IssueProposition.statusOf(issue) === 'PENDING';
  }

  static commentRequired(issue: IssuePropositionEnum): boolean {
    return issue === 'AVIS_NON_CONFORME_OU_DEFAVORABLE';
  }

  static commentSeenBy(props: { comment: string | null; role: RoleEnum }): string | null {
    return isSecretariat(props.role) ? props.comment : null;
  }

  static selectableIssues(formation: FormationEnum): SelectableIssueProposition[] {
    return ISSUES_IN_SELECTION_ORDER.map((value) => ({
      commentRequired: IssueProposition.commentRequired(value),
      label: issuePropositionLabel({ formation, issue: value }),
      value,
    }));
  }

  private constructor(
    readonly issue: IssuePropositionEnum,
    readonly comment: string | null,
  ) {}

  static from(props: { comment: string | null; issue: string }): IssueProposition {
    const issue = this.assertIsIssueProposition(props.issue);
    const comment = this.assertRequiredComment({
      comment: props.comment,
      issue,
    });

    return new IssueProposition(issue, comment);
  }

  private static assertIsIssueProposition(value: any): IssuePropositionEnum {
    if (!ISSUES_PROPOSITION.includes(value)) {
      throw new UnknownIssueProposition(value);
    }

    return value;
  }

  private static assertRequiredComment(props: {
    comment: string | null;
    issue: IssuePropositionEnum;
  }): string | null {
    const comment = props.comment?.trim() || null;
    if (IssueProposition.commentRequired(props.issue) && !isDefined(comment)) {
      throw new IssuePropositionRequiresComment(props.issue);
    }

    return comment;
  }
}

export class UnknownIssueProposition extends Error {
  constructor(readonly issue: string) {
    super();
  }
}

export class IssuePropositionRequiresComment extends Error {
  constructor(readonly issue: IssuePropositionEnum) {
    super();
  }
}

export function issuePropositionLabel(props: {
  formation: FormationEnum;
  issue: IssuePropositionEnum;
}): string {
  switch (props.issue) {
    case 'AVIS_CONFORME_OU_FAVORABLE': {
      switch (props.formation) {
        case 'PARQUET':
          return 'avis favorable';
        case 'SIEGE':
          return 'avis conforme';
        default:
          return assertNever(props.formation);
      }
    }

    case 'AVIS_NON_CONFORME_OU_DEFAVORABLE': {
      switch (props.formation) {
        case 'PARQUET':
          return 'avis défavorable';
        case 'SIEGE':
          return 'avis non conforme';
        default:
          return assertNever(props.formation);
      }
    }

    case 'SURSIS_A_STATUER':
      return 'sursis à statuer';

    case 'RETRAIT':
      return 'retrait';

    case 'DESISTEMENT':
      return 'retrait (désistement)';

    case 'ATTENTE_COMPLEMENT_DSJ':
      return 'en attente complément DSJ';

    default:
      return assertNever(props.issue);
  }
}
