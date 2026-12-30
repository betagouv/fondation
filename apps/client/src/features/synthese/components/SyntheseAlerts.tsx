import { FormattedMessage } from 'react-intl';

import { useIsSg } from '@/features/auth/hooks/roles.hook';
import { useSynthese } from '@/features/synthese/context/SyntheseContext';
import { AuditionAnnouncedBanner, AuditionScheduledBanner } from '@/shared/components/audition-banner';
import { AlertBanner } from '@/shared/ui/alert-banner';
import { isAuditionMissing } from '@/utils/audition-expectation.util';

export function SyntheseAlerts() {
  const isSg = useIsSg();
  const { synthese } = useSynthese();
  const outcome = synthese.outcome?.status === 'FINAL' ? synthese.outcome : null;
  const auditionMissing = isAuditionMissing(synthese);

  return (
    <div className="flex flex-col empty:hidden">
      {outcome && (
        <AlertBanner
          fullWidth
          icon="fr-icon-warning-fill"
          message={
            isSg ? (
              <FormattedMessage
                defaultMessage={`L'issue "{label}" a déjà été renseignée pour ce dossier : une synthèse n'est probablement plus nécessaire`}
                values={{ label: outcome.label }}
              />
            ) : (
              <FormattedMessage
                defaultMessage={`L'issue "{label}" a déjà été renseignée pour ce dossier : cette synthèse n'est peut-être plus d'actualité`}
                values={{ label: outcome.label }}
              />
            )
          }
          tone="warning"
        />
      )}
      {isSg && (auditionMissing || synthese.rapporteursMissing) && (
        <AlertBanner
          fullWidth
          icon="fr-icon-warning-fill"
          message={
            auditionMissing && synthese.rapporteursMissing ? (
              <FormattedMessage defaultMessage="Une audition est à prévoir et 2 rapporteurs sont attendus pour ce poste" />
            ) : auditionMissing && synthese.auditionRequirement === 'POSITION' ? (
              <FormattedMessage defaultMessage="Une audition est à prévoir pour ce poste" />
            ) : auditionMissing ? (
              <FormattedMessage defaultMessage="Magistrat à convoquer en audition" />
            ) : (
              <FormattedMessage defaultMessage="2 rapporteurs sont attendus pour ce poste" />
            )
          }
          tone="warning"
        />
      )}
      {!isSg && auditionMissing && <AuditionAnnouncedBanner fullWidth />}
      <AuditionScheduledBanner date={synthese.auditionDate} fullWidth time={synthese.auditionTime} />
    </div>
  );
}
