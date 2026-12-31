import clsx from 'clsx';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link, useSearchParams } from 'react-router';

import { AUTHORIZED_ROLES } from '@/features/auth/constants/authorized-roles.constants';
import { isAuthorized } from '@/features/auth/guards/role-guard';
import { MembreOngoingSessions } from '@/features/sessions/components/MembreOngoingSessions';
import { VeilleDesPostesCard } from '@/features/veille-des-postes/components/VeilleDesPostesCard';
import { LoadFailure } from '@/shared/ui/load-failure';
import { clock } from '@/utils/clock';
import { greetingAt, GreetingMessages } from '@/utils/greeting.utils';
import { MEMBRE_CSM_HOME_PATH, ROUTE_PATHS } from '@/utils/route-path.utils';
import { useUser } from '@queries/auth.queries';
import { useListMembreGdsSessions } from '@queries/membres.queries';

/** the look of the DSFR tabs on links: the DSFR only draws the current one from aria-selected, reserved to real tabs */
const POUVOIR_DE_PROPOSITION_CLASS =
  'fr-tabs__tab w-full! justify-center bg-(--background-action-low-blue-france) text-(--text-action-high-blue-france) aria-[current=page]:bg-(--background-default-grey) aria-[current=page]:text-(--text-active-blue-france) aria-[current=page]:shadow-[inset_0_2px_0_0_var(--border-active-blue-france)]';

export function MembreHomePage() {
  const { formatMessage } = useIntl();
  const { user } = useUser();
  const [searchParams] = useSearchParams();
  const choosesPouvoirDeProposition = isAuthorized(user, AUTHORIZED_ROLES.CSM_MEMBRE);
  const isCsm = choosesPouvoirDeProposition && searchParams.get('pouvoir') === 'csm';

  return (
    <div className="grow">
      <div className="bg-(--blue-france-925-125)">
        <div
          className={clsx('fr-container flex flex-col gap-16 pt-20', !choosesPouvoirDeProposition && 'pb-12')}
        >
          <div>
            <h1 className="fr-h3 text-(--text-title-blue-france)">
              <FormattedMessage
                {...GreetingMessages[greetingAt(clock.now())]}
                values={{ civility: user?.civility }}
              />
            </h1>
            {choosesPouvoirDeProposition && (
              <p className="fr-text--lg fr-mb-0">
                <FormattedMessage defaultMessage="Sur quel pouvoir de proposition souhaitez-vous travailler ?" />
              </p>
            )}
          </div>

          {choosesPouvoirDeProposition && (
            <nav aria-label={formatMessage({ defaultMessage: 'Pouvoir de proposition' })}>
              <ul className="fr-tabs__list m-0 gap-6 p-0 [&>li]:flex-1 md:[&>li]:max-w-sm">
                <li>
                  <Link
                    aria-current={isCsm ? undefined : 'page'}
                    className={POUVOIR_DE_PROPOSITION_CLASS}
                    to={ROUTE_PATHS.TRANSPARENCES.DASHBOARD}
                  >
                    <FormattedMessage defaultMessage="Garde des Sceaux" />
                  </Link>
                </li>
                <li>
                  <Link
                    aria-current={isCsm ? 'page' : undefined}
                    className={POUVOIR_DE_PROPOSITION_CLASS}
                    to={MEMBRE_CSM_HOME_PATH}
                  >
                    <FormattedMessage defaultMessage="CSM" />
                  </Link>
                </li>
              </ul>
            </nav>
          )}
        </div>
      </div>

      <div className="fr-container pt-14 pb-12">
        {isCsm ? <VeilleDesPostesCard /> : <MembreGdsSessions />}
      </div>
    </div>
  );
}

function MembreGdsSessions() {
  const { user } = useUser();
  const sessions = useListMembreGdsSessions({ userId: user?.id });

  if (sessions.isError) {
    return (
      <LoadFailure
        isRetrying={sessions.isRefetching}
        message={<FormattedMessage defaultMessage="Les sessions en cours n'ont pas pu être chargées" />}
        onRetry={() => void sessions.refetch()}
      />
    );
  }

  return sessions.data ? (
    <MembreOngoingSessions sessions={sessions.data.items} />
  ) : (
    <p className="fr-mb-0" role="status">
      <FormattedMessage defaultMessage="Chargement des sessions en cours..." />
    </p>
  );
}
