import { useIntl } from 'react-intl';

import {
  juridictionsByMember,
  type ExcludedJuridictionConflict,
} from '../context/member-excluded-juridictions';

export function useExcludedJuridictionTitles(
  conflicts: readonly ExcludedJuridictionConflict[],
): ReadonlyMap<string, string> {
  const { formatList, formatMessage } = useIntl();
  const titles = new Map<string, string>();

  for (const [memberId, { juridictions, memberName }] of juridictionsByMember(conflicts)) {
    titles.set(
      memberId,
      formatMessage(
        {
          defaultMessage:
            '{count, plural, one {Juridiction exclue} other {Juridictions exclues}} pour {memberName} : {juridictions}',
        },
        { count: juridictions.length, juridictions: formatList(juridictions), memberName },
      ),
    );
  }

  return titles;
}
