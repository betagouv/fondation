import { useIntl } from 'react-intl';

import {
  juridictionsByMembre,
  type ExcludedJuridictionConflict,
} from '../context/membre-excluded-juridictions';

export function useExcludedJuridictionTitles(
  conflicts: readonly ExcludedJuridictionConflict[],
): ReadonlyMap<string, string> {
  const { formatList, formatMessage } = useIntl();
  const titles = new Map<string, string>();

  for (const [membreId, { juridictions, membreName }] of juridictionsByMembre(conflicts)) {
    titles.set(
      membreId,
      formatMessage(
        {
          defaultMessage:
            '{count, plural, one {Juridiction exclue} other {Juridictions exclues}} pour {membreName} : {juridictions}',
        },
        { count: juridictions.length, juridictions: formatList(juridictions), membreName },
      ),
    );
  }

  return titles;
}
