import type { SessionIssue } from '@/features/propositions-table/context/propositions-table.context';
import type { FormationEnum } from '@/shared/enums/formation.enum';

export function makeSessionIssues(formation: FormationEnum): SessionIssue[] {
  const decisionLabels =
    formation === 'PARQUET'
      ? { AVIS_CONFORME_OU_FAVORABLE: 'avis favorable', AVIS_NON_CONFORME_OU_DEFAVORABLE: 'avis défavorable' }
      : {
          AVIS_CONFORME_OU_FAVORABLE: 'avis conforme',
          AVIS_NON_CONFORME_OU_DEFAVORABLE: 'avis non conforme',
        };

  return [
    {
      commentRequired: false,
      label: decisionLabels.AVIS_CONFORME_OU_FAVORABLE,
      value: 'AVIS_CONFORME_OU_FAVORABLE',
    },
    {
      commentRequired: true,
      label: decisionLabels.AVIS_NON_CONFORME_OU_DEFAVORABLE,
      value: 'AVIS_NON_CONFORME_OU_DEFAVORABLE',
    },
    { commentRequired: false, label: 'sursis à statuer', value: 'SURSIS_A_STATUER' },
    { commentRequired: false, label: 'en attente complément DSJ', value: 'ATTENTE_COMPLEMENT_DSJ' },
    { commentRequired: false, label: 'retrait (désistement)', value: 'DESISTEMENT' },
    { commentRequired: false, label: 'retrait', value: 'RETRAIT' },
  ];
}
