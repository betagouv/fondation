import clsx from 'clsx';
import { useIntl } from 'react-intl';

import type { AppelACandidaturesPosteGroup } from '@queries/appels-a-candidatures.queries';

import { ActiveCandidatureCountBadge } from './CandidatureBadges';

/** a poste whose candidatures were all withdrawn or closed stays listed */
export function AppliedPostesNavigation(props: {
  className?: string;
  groups: AppelACandidaturesPosteGroup[];
  onChange: (posteId: string) => void;
  selectedId: string;
}) {
  const { formatMessage } = useIntl();
  const isGrouped = props.groups.length > 1;
  const appliedGroups = props.groups
    .map((group) => ({ ...group, postes: group.postes.filter((poste) => poste.hasCandidatures) }))
    .filter(({ postes }) => postes.length > 0);
  if (appliedGroups.length === 0) return null;

  return (
    <nav
      aria-label={formatMessage({ defaultMessage: 'Postes avec des candidatures' })}
      // a general appel can list more than a hundred postes
      className={clsx('flex max-h-[70vh] flex-col gap-3 overflow-y-auto p-1', props.className)}
    >
      {appliedGroups.map((group) => (
        <div key={group.id}>
          {isGrouped && (
            <h3 className="fr-text--md fr-mb-2v font-bold text-(--text-title-grey)">{group.label}</h3>
          )}
          <ul className="fr-raw-list">
            {group.postes.map((poste) => (
              <li key={poste.id}>
                <button
                  aria-current={poste.id === props.selectedId}
                  className={clsx(
                    'flex w-full items-start justify-between gap-2 px-2 py-1.5 text-left text-sm',
                    poste.id === props.selectedId && 'bg-(--background-action-low-blue-france) font-bold',
                  )}
                  onClick={() => props.onChange(poste.id)}
                  type="button"
                >
                  <span>{isGrouped ? poste.shortLabel : poste.label}</span>
                  <ActiveCandidatureCountBadge count={poste.activeCandidatureCount} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
