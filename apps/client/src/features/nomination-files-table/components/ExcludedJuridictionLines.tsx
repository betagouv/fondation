import clsx from 'clsx';
import { FormattedMessage, useIntl } from 'react-intl';

import {
  excludedJuridictionLines,
  type ExcludedJuridictionConflict,
} from '../context/member-excluded-juridictions';

export function ExcludedJuridictionLines(props: {
  className?: string;
  conflicts: readonly ExcludedJuridictionConflict[];
}) {
  const { formatList } = useIntl();

  const lines = excludedJuridictionLines(props.conflicts);
  if (lines.length === 0) return null;

  return (
    <ul className={clsx('fr-mb-0 flex flex-col gap-1', props.className)}>
      {lines.map(({ juridictions, memberNames }) => (
        <li key={JSON.stringify(juridictions)}>
          <FormattedMessage
            defaultMessage="{count, plural, one {Juridiction exclue} other {Juridictions exclues}} pour {memberNames} : {juridictions}"
            values={{
              count: juridictions.length,
              juridictions: formatList(juridictions),
              memberNames: formatList(memberNames),
            }}
          />
        </li>
      ))}
    </ul>
  );
}
