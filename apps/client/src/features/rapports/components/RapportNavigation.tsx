import { FormattedMessage, useIntl } from 'react-intl';
import { Link, useLocation } from 'react-router';

import { getGdsRapportPath } from '@/utils/route-path.utils';
import type { ListedMembreSessionRapportsDto } from '@api/types';
import { useUser } from '@queries/auth.queries';
import { useListMembreSessionRapports } from '@queries/membres.queries';

type MembreSessionRapport = ListedMembreSessionRapportsDto['items'][number];

export function RapportNavigation(props: { rapportId: string; sessionId: string }) {
  const { formatMessage } = useIntl();
  const location = useLocation();
  const { user } = useUser();
  const { data } = useListMembreSessionRapports({ sessionId: props.sessionId, userId: user?.id });

  const rapports = data?.items ?? [];
  const position = rapports.findIndex(({ rapport }) => rapport.id === props.rapportId);
  if (position === -1) return null;

  const previous = rapports[position - 1];
  const next = rapports[position + 1];
  if (!previous && !next) return null;

  const describe = ({ name, number }: MembreSessionRapport) =>
    number === null
      ? name
      : formatMessage({ defaultMessage: 'n°{number} - {name}' }, { name, number: String(number) });

  return (
    <nav
      aria-label={formatMessage({ defaultMessage: 'Navigation entre mes rapports' })}
      className="border-t border-b border-(--border-default-grey)"
    >
      <div className="fr-container fr-py-3v flex items-center justify-between gap-4">
        {previous ? (
          <Link
            className="fr-link fr-link--sm fr-link--icon-left fr-icon-arrow-left-s-line bg-none! font-medium no-underline!"
            state={location.state}
            to={getGdsRapportPath(previous.rapport.id)}
          >
            <FormattedMessage
              defaultMessage="Précédent : {rapport}"
              values={{ rapport: describe(previous) }}
            />
          </Link>
        ) : (
          <span />
        )}

        {next && (
          <Link
            className="fr-link fr-link--sm fr-link--icon-right fr-icon-arrow-right-s-line bg-none! font-medium no-underline!"
            state={location.state}
            to={getGdsRapportPath(next.rapport.id)}
          >
            <FormattedMessage defaultMessage="Suivant : {rapport}" values={{ rapport: describe(next) }} />
          </Link>
        )}
      </div>
    </nav>
  );
}
