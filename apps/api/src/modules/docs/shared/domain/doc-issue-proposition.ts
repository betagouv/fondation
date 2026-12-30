import { assertNever } from '../../../../utils/assert-never';
import { FormationEnum } from '../../../shared/formation.enum';
import { IssuePropositionEnum, issuePropositionLabel } from '../../../shared/issue-proposition.enum';

export const FINAL_DOC_ISSUES_PROPOSITION = [
  'AVIS_NON_CONFORME_OU_DEFAVORABLE',
  'AVIS_CONFORME_OU_FAVORABLE',
  'RETRAIT',
] as const;
export type FinalDocIssuePropositionEnum = (typeof FINAL_DOC_ISSUES_PROPOSITION)[number];

export const DOC_ISSUES_PROPOSITION = [...FINAL_DOC_ISSUES_PROPOSITION, 'SURSIS_A_STATUER'] as const;
export type DocIssuePropositionEnum = (typeof DOC_ISSUES_PROPOSITION)[number];

export function isFinalDocIssueProposition(
  issue: DocIssuePropositionEnum,
): issue is FinalDocIssuePropositionEnum {
  return (FINAL_DOC_ISSUES_PROPOSITION as readonly DocIssuePropositionEnum[]).includes(issue);
}

export function issuePropositionToDocIssueProposition(value: IssuePropositionEnum): DocIssuePropositionEnum {
  switch (value) {
    case 'ATTENTE_COMPLEMENT_DSJ':
    case 'SURSIS_A_STATUER':
      return 'SURSIS_A_STATUER';

    case 'AVIS_NON_CONFORME_OU_DEFAVORABLE':
      return 'AVIS_NON_CONFORME_OU_DEFAVORABLE';

    case 'AVIS_CONFORME_OU_FAVORABLE':
      return 'AVIS_CONFORME_OU_FAVORABLE';

    case 'RETRAIT':
    case 'DESISTEMENT':
      return 'RETRAIT';

    default:
      return assertNever(value);
  }
}

export function docIssuePropositionLabel(props: {
  formation: FormationEnum;
  issue: DocIssuePropositionEnum;
}): string {
  switch (props.issue) {
    case 'AVIS_CONFORME_OU_FAVORABLE':
    case 'AVIS_NON_CONFORME_OU_DEFAVORABLE':
      return issuePropositionLabel(props);

    case 'SURSIS_A_STATUER':
      return 'sursis à statuer';

    case 'RETRAIT':
      return 'retrait';

    default:
      return assertNever(props.issue);
  }
}

export function docIssuePropositionSectionTitle(props: {
  count: number;
  formation: FormationEnum;
  issue: DocIssuePropositionEnum;
}): string {
  switch (props.issue) {
    case 'AVIS_NON_CONFORME_OU_DEFAVORABLE':
      switch (props.formation) {
        case 'PARQUET':
          return props.count > 1 ? 'Avis défavorables' : 'Avis défavorable';
        case 'SIEGE':
          return props.count > 1 ? 'Avis non conformes' : 'Avis non conforme';
        default:
          return assertNever(props.formation);
      }

    case 'AVIS_CONFORME_OU_FAVORABLE':
      switch (props.formation) {
        case 'PARQUET':
          return props.count > 1 ? 'Avis favorables' : 'Avis favorable';
        case 'SIEGE':
          return props.count > 1 ? 'Avis conformes' : 'Avis conforme';
        default:
          return assertNever(props.formation);
      }

    case 'RETRAIT':
      return props.count > 1 ? 'Retraits' : 'Retrait';

    case 'SURSIS_A_STATUER':
      return 'Sursis';

    default:
      return assertNever(props.issue);
  }
}
