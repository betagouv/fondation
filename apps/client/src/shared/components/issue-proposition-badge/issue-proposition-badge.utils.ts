import type { AlertProps } from '@codegouvfr/react-dsfr/Alert';

import type { FormationEnum } from '@/shared/enums/formation.enum';
import type { IssuePropositionEnum } from '@/shared/enums/issue-proposition.enum';

const ISSUE_PROPOSITION_BADGE_LABELS = {
  PARQUET: {
    ATTENTE_COMPLEMENT_DSJ: 'complément DSJ',
    AVIS_CONFORME_OU_FAVORABLE: 'favorable',
    AVIS_NON_CONFORME_OU_DEFAVORABLE: 'défavorable',
    DESISTEMENT: 'désistement',
    RETRAIT: 'retrait',
    SURSIS_A_STATUER: 'sursis',
  },
  SIEGE: {
    ATTENTE_COMPLEMENT_DSJ: 'complément DSJ',
    AVIS_CONFORME_OU_FAVORABLE: 'conforme',
    AVIS_NON_CONFORME_OU_DEFAVORABLE: 'non conforme',
    DESISTEMENT: 'désistement',
    RETRAIT: 'retrait',
    SURSIS_A_STATUER: 'sursis',
  },
} as const satisfies Record<FormationEnum, Record<IssuePropositionEnum, string>>;

const ISSUE_PROPOSITION_BADGE_ACRONYM = {
  PARQUET: {
    ATTENTE_COMPLEMENT_DSJ: 'DSJ',
    AVIS_CONFORME_OU_FAVORABLE: 'AF',
    AVIS_NON_CONFORME_OU_DEFAVORABLE: 'AD',
    DESISTEMENT: 'RD',
    RETRAIT: 'R',
    SURSIS_A_STATUER: 'SAS',
  },
  SIEGE: {
    ATTENTE_COMPLEMENT_DSJ: 'DSJ',
    AVIS_CONFORME_OU_FAVORABLE: 'AC',
    AVIS_NON_CONFORME_OU_DEFAVORABLE: 'ANC',
    DESISTEMENT: 'RD',
    RETRAIT: 'R',
    SURSIS_A_STATUER: 'SAS',
  },
} as const satisfies Record<FormationEnum, Record<IssuePropositionEnum, string>>;

const ISSUE_PROPOSITION_BADGE_SEVERITY = {
  ATTENTE_COMPLEMENT_DSJ: 'info',
  AVIS_CONFORME_OU_FAVORABLE: 'success',
  AVIS_NON_CONFORME_OU_DEFAVORABLE: 'error',
  DESISTEMENT: undefined,
  RETRAIT: 'warning',
  SURSIS_A_STATUER: 'info',
} as const satisfies Record<IssuePropositionEnum, AlertProps.Severity | undefined>;

export function issuePropositionBadge(props: { formation: FormationEnum; issue: IssuePropositionEnum }) {
  return {
    acronym: ISSUE_PROPOSITION_BADGE_ACRONYM[props.formation][props.issue],
    badge: ISSUE_PROPOSITION_BADGE_LABELS[props.formation][props.issue],
    severity: ISSUE_PROPOSITION_BADGE_SEVERITY[props.issue],
  };
}
