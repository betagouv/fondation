import { cx } from '@codegouvfr/react-dsfr/fr/cx';
import type { ReactNode } from 'react';
import { useIntl } from 'react-intl';

import { FormattedBirthDate } from '@/i18n/components';
import type { PlainDateOnly } from '@/utils/date-only.util';
import { gradeAndPosteLabel } from '@/utils/poste.utils';

function TextValue(props: { label: string; value: ReactNode }) {
  return (
    <div className="leading-6">
      <span className={cx('fr-text--bold')}>{`${props.label} : `}</span>
      <span>{props.value}</span>
    </div>
  );
}

export function IdentityList(props: {
  birthDate: PlainDateOnly | null;
  currentPoste: string | null;
  grade: string | null;
  posteDuration?: ReactNode;
  rank: string | null;
  targetedGrade: string | null;
  targetedPoste: string | null;
}) {
  const { formatMessage } = useIntl();

  const currentPoste = gradeAndPosteLabel(props.grade, props.currentPoste);
  const targetedPoste = gradeAndPosteLabel(props.targetedGrade, props.targetedPoste);

  return (
    <div className="flex flex-col gap-2">
      {props.birthDate && (
        <TextValue
          label={formatMessage({ defaultMessage: 'Date de naissance' })}
          value={<FormattedBirthDate value={props.birthDate} />}
        />
      )}

      {currentPoste && (
        <TextValue label={formatMessage({ defaultMessage: 'Poste actuel' })} value={currentPoste} />
      )}

      {props.posteDuration && (
        <TextValue
          label={formatMessage({ defaultMessage: 'Durée sur le poste' })}
          value={props.posteDuration}
        />
      )}

      {targetedPoste && (
        <TextValue label={formatMessage({ defaultMessage: 'Poste cible' })} value={targetedPoste} />
      )}

      {props.rank && (
        <TextValue
          label={formatMessage({ defaultMessage: 'Rang' })}
          value={props.rank.replace(/^\(|\)$/g, '')}
        />
      )}
    </div>
  );
}
