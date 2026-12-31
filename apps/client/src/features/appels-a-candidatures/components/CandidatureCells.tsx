import clsx from 'clsx';
import { FormattedMessage } from 'react-intl';
import { generatePath, Link } from 'react-router';

import { useIsSgNavigation } from '@/features/auth/hooks/roles.hook';
import { BACK_TO_REFERRER } from '@/shared/hooks/useBackThroughHistory';
import { formatDateOnly } from '@/utils/date-only.util';
import { getMagistratDetailsPath, ROUTE_PATHS } from '@/utils/route-path.utils';
import type { FoundCandidatureDto, ListedCandidaturesDto } from '@api/types';

import { UnverifiedMagistratBadge } from './CandidatureBadges';

type ListedCandidature = ListedCandidaturesDto['items'][number];

export function CandidatureMagistratCell(props: Pick<ListedCandidature, 'magistrat' | 'magistratStatus'>) {
  const isSg = useIsSgNavigation();

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 leading-6">
      {/* the span keeps the link inline: as a flex item it would draw the DSFR underline under its last line only */}
      <span>
        <Link
          className="fr-link fr-link--sm fr-icon-account-circle-fill fr-link--icon-left box-decoration-clone"
          to={getMagistratDetailsPath({ context: isSg ? 'sg' : 'membre', magistratId: props.magistrat.id })}
        >
          {props.magistrat.name}
        </Link>
      </span>
      <UnverifiedMagistratBadge magistratStatus={props.magistratStatus} />
    </div>
  );
}

export function CandidatureSubmittedOnCell(
  props: Pick<ListedCandidature, 'modifiedOn' | 'submittedOn'> &
    Partial<Pick<ListedCandidature, 'closedOn' | 'withdrawnOn'>>,
) {
  return (
    <span className="flex flex-col gap-1">
      {formatDateOnly(props.submittedOn)}
      {props.modifiedOn && (
        <span className="text-xs leading-4.5 text-(--text-mention-grey)">
          <FormattedMessage
            defaultMessage="Modifiée le {date}"
            values={{ date: formatDateOnly(props.modifiedOn) }}
          />
        </span>
      )}
      {props.withdrawnOn && (
        <span className="text-xs leading-4.5 text-(--text-mention-grey)">
          <FormattedMessage
            defaultMessage="Retirée le {date}"
            values={{ date: formatDateOnly(props.withdrawnOn) }}
          />
        </span>
      )}
      {props.closedOn && (
        <span className="text-xs leading-4.5 text-(--text-mention-grey)">
          <FormattedMessage
            defaultMessage="Close le {date}"
            values={{ date: formatDateOnly(props.closedOn) }}
          />
        </span>
      )}
    </span>
  );
}

export function CandidatureAppel(props: { appel: FoundCandidatureDto['appel']; small?: boolean }) {
  const { deadline, id, label, publishedOn } = props.appel;
  // the membres have no page for an appel
  const opensAppel = useIsSgNavigation();

  return (
    <span className={clsx('flex flex-col items-start', props.small ? 'gap-1' : 'gap-3 leading-6')}>
      {/* the span keeps the link inline: as a flex item it would draw the DSFR underline under its last line only */}
      <span>
        {opensAppel ? (
          <Link
            className={clsx('fr-link box-decoration-clone', props.small && 'fr-link--sm')}
            // shown on the vivier of a poste only: "Retour" on the appel comes back to the vivier
            state={BACK_TO_REFERRER}
            to={generatePath(ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_DETAILS, { appelId: id })}
          >
            {label}
          </Link>
        ) : (
          label
        )}
      </span>
      {publishedOn && (
        <span className={clsx('text-(--text-mention-grey)', props.small && 'text-xs leading-4.5')}>
          {deadline ? (
            <FormattedMessage
              defaultMessage="Du {publishedOn} au {deadline}"
              values={{ deadline: formatDateOnly(deadline), publishedOn: formatDateOnly(publishedOn) }}
            />
          ) : (
            <FormattedMessage
              defaultMessage="Publié le {publishedOn}"
              values={{ publishedOn: formatDateOnly(publishedOn) }}
            />
          )}
        </span>
      )}
    </span>
  );
}
