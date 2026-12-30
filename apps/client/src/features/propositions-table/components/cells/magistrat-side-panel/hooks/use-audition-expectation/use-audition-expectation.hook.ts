import { useIntl } from 'react-intl';

import { useIsSgNavigation } from '@/features/auth/hooks/roles.hook';
import { areRapporteursMissing, isAuditionMissing } from '@/utils/audition-expectation.util';
import type { SessionProposition } from '@queries/nomination-sessions.queries';

type AuditionExpectation = {
  /** the membres hear about an audition to schedule, the secretariat is asked to schedule it */
  auditionAnnounced: boolean;
  auditionMissing: boolean;
  labels: string[];
  rapporteursMissing: boolean;
};

export function useAuditionExpectation(
  proposition: SessionProposition,
  options: { selectedRapporteursCount?: number } = {},
): AuditionExpectation {
  const { formatMessage } = useIntl();
  const isSg = useIsSgNavigation();

  const auditionMissing = isAuditionMissing(proposition);
  const rapporteursMissing = areRapporteursMissing(
    {
      canAffectRapporteurs: proposition.canUpdate,
      expectedRapporteursCount: proposition.expectedRapporteursCount,
    },
    options.selectedRapporteursCount ?? proposition.rapporteurs.length,
  );
  const rapporteursAnnounced = isSg && rapporteursMissing;

  function labels() {
    const announcements: string[] = [];
    if (isSg && auditionMissing)
      announcements.push(
        proposition.auditionRequirement === 'POSTE'
          ? formatMessage({ defaultMessage: 'Une audition est à prévoir pour ce poste' })
          : formatMessage({ defaultMessage: 'Magistrat à convoquer en audition' }),
      );
    if (rapporteursAnnounced)
      announcements.push(formatMessage({ defaultMessage: '2 rapporteurs sont attendus pour ce poste' }));

    return announcements;
  }

  return {
    auditionAnnounced: !isSg && auditionMissing,
    auditionMissing,
    labels: labels(),
    rapporteursMissing,
  };
}
