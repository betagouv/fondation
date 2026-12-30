import { useIntl } from 'react-intl';

import { membreFullName } from '@/utils/user.utils';
import type { SessionProposition } from '@queries/nomination-sessions.queries';

/**
 * the warning on each rapporteur's tag: the excluded juridictions, and the proposed magistrat when the
 * rapporteur in place excluded them since, which the API serves to the secretariat only
 */
export function useRapporteurWarnings(
  proposition: SessionProposition,
  juridictionTitles: ReadonlyMap<string, string>,
): ReadonlyMap<string, string> {
  const { formatMessage } = useIntl();
  const warnings = new Map(juridictionTitles);

  for (const { id } of proposition.rapporteurWarnings) {
    const rapporteur = proposition.rapporteurs.find((candidate) => candidate.id === id);
    if (!rapporteur) continue;

    const title = formatMessage(
      { defaultMessage: 'Magistrat proposé exclu pour {membreName}' },
      { membreName: membreFullName(rapporteur) },
    );
    const juridictions = warnings.get(id);
    warnings.set(id, juridictions ? `${juridictions}. ${title}` : title);
  }

  return warnings;
}
