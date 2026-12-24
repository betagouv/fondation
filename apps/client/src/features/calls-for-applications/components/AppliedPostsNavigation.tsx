import clsx from 'clsx';
import { useIntl } from 'react-intl';

import type { CallForApplicationsPostGroup } from '@queries/calls-for-applications.queries';

import { ActiveApplicationCountBadge } from './ApplicationBadges';

/** a post whose applications were all withdrawn or closed stays listed */
export function AppliedPostsNavigation(props: {
  className?: string;
  groups: CallForApplicationsPostGroup[];
  onChange: (postId: string) => void;
  selectedId: string;
}) {
  const { formatMessage } = useIntl();
  const isGrouped = props.groups.length > 1;
  const appliedGroups = props.groups
    .map((group) => ({ ...group, posts: group.posts.filter((post) => post.hasApplications) }))
    .filter(({ posts }) => posts.length > 0);
  if (appliedGroups.length === 0) return null;

  return (
    <nav
      aria-label={formatMessage({ defaultMessage: 'Postes avec des candidatures' })}
      // a general call can list more than a hundred posts
      className={clsx('flex max-h-[70vh] flex-col gap-3 overflow-y-auto p-1', props.className)}
    >
      {appliedGroups.map((group) => (
        <div key={group.id}>
          {isGrouped && (
            <h3 className="fr-text--md fr-mb-2v font-bold text-(--text-title-grey)">{group.label}</h3>
          )}
          <ul className="fr-raw-list">
            {group.posts.map((post) => (
              <li key={post.id}>
                <button
                  aria-current={post.id === props.selectedId}
                  className={clsx(
                    'flex w-full items-start justify-between gap-2 px-2 py-1.5 text-left text-sm',
                    post.id === props.selectedId && 'bg-(--background-action-low-blue-france) font-bold',
                  )}
                  onClick={() => props.onChange(post.id)}
                  type="button"
                >
                  <span>{isGrouped ? post.shortLabel : post.label}</span>
                  <ActiveApplicationCountBadge count={post.activeApplicationCount} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
