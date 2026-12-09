import { parseAsString, useQueryState } from 'nuqs';
import { FormattedMessage, useIntl } from 'react-intl';

import {
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxRoot,
} from '@/shared/ui/combobox';
import { LoadFailure } from '@/shared/ui/load-failure';
import {
  type CallForApplicationsPost,
  type CallForApplicationsPostGroup,
  useCallForApplicationsPostsQuery,
} from '@queries/calls-for-applications.queries';

import { ApplicationSidePanel } from './ApplicationSidePanel';
import { PostApplicationsTable } from './PostApplicationsTable';

function PostSelector(props: {
  group: CallForApplicationsPostGroup;
  onChange: (post: CallForApplicationsPost | null) => void;
  selected: CallForApplicationsPost | null;
}) {
  const { formatMessage } = useIntl();

  return (
    <ComboboxRoot
      items={props.group.posts}
      itemToStringLabel={(post) => post.label}
      onValueChange={props.onChange}
      value={props.selected}
    >
      <ComboboxInput
        label={props.group.label}
        placeholder={formatMessage({ defaultMessage: 'Rechercher un poste' })}
      />
      <ComboboxContent>
        <ComboboxEmpty>
          {formatMessage({ defaultMessage: 'Aucun poste ne correspond à la recherche' })}
        </ComboboxEmpty>
        <ComboboxList>
          {(post: CallForApplicationsPost) => (
            <ComboboxItem className="flex justify-between gap-4" key={post.id} value={post}>
              <span>{post.label}</span>
              <span className="shrink-0 text-(--text-mention-grey)">
                <FormattedMessage
                  defaultMessage="{count, plural, one {# candidature active} other {# candidatures actives}}"
                  values={{ count: post.activeApplicationCount }}
                />
              </span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </ComboboxRoot>
  );
}

/**
 * the applications received for one post of the call, chosen among its posts when it has more than one: one selector
 * per group of posts, choosing in one empties the others
 */
export function PostApplications(props: { callId: string }) {
  const { data, isError, isFetching, refetch } = useCallForApplicationsPostsQuery(props.callId);
  const [postId, setPostId] = useQueryState('poste', parseAsString);
  const [applicationId, setApplicationId] = useQueryState('candidature', parseAsString);
  const groups = (data?.groups ?? []).filter((group) => group.posts.length > 0);
  const posts = groups.flatMap((group) => group.posts);
  // an address can name a post the call no longer has: nothing is chosen then
  const selected = posts.length === 1 ? posts[0]! : (posts.find((post) => post.id === postId) ?? null);

  // a failed refresh keeps the posts already loaded
  if (isError && !data) {
    return (
      <LoadFailure
        isRetrying={isFetching}
        message={<FormattedMessage defaultMessage="Les postes de l'appel n'ont pas pu être chargés" />}
        onRetry={() => void refetch()}
      />
    );
  }
  if (!data) return null;

  return (
    <div className="flex flex-col gap-4">
      {posts.length > 1 && (
        <div className="flex flex-wrap gap-4">
          {groups.map((group) => {
            const groupSelected = selected && group.posts.includes(selected) ? selected : null;
            return (
              <div className="w-xl max-w-full" key={group.id}>
                <PostSelector
                  group={group}
                  onChange={(post) => {
                    // Base UI clears the value of a selector whose text is erased, even one that held nothing:
                    // that would drop the post chosen in another selector
                    if (!post && !groupSelected) return;
                    void setPostId(post?.id ?? null);
                    // the application opened belongs to the post left
                    void setApplicationId(null);
                  }}
                  selected={groupSelected}
                />
              </div>
            );
          })}
        </div>
      )}
      {selected ? (
        <PostApplicationsTable
          callId={props.callId}
          onOpenApplication={setApplicationId}
          postId={selected.id}
          postLabel={selected.label}
        />
      ) : (
        <p className="fr-mb-0 text-sm text-(--text-mention-grey)">
          {posts.length === 0 ? (
            <FormattedMessage defaultMessage="L'appel ne vise aucun poste" />
          ) : (
            <FormattedMessage defaultMessage="Choisissez un poste pour voir ses candidatures" />
          )}
        </p>
      )}
      <ApplicationSidePanel
        applicationId={applicationId}
        callId={props.callId}
        onClose={() => void setApplicationId(null)}
      />
    </div>
  );
}
