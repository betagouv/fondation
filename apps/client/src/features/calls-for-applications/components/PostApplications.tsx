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
import {
  type CallForApplicationsPost,
  useCallForApplicationsPostsQuery,
} from '@queries/calls-for-applications.queries';

import { PostApplicationsTable } from './PostApplicationsTable';

function postLabelOf(post: CallForApplicationsPost): string {
  return post.function ? `${post.function.label} – ${post.label}` : post.label;
}

function PostSelector(props: {
  onChange: (post: CallForApplicationsPost | null) => void;
  posts: CallForApplicationsPost[];
  selected: CallForApplicationsPost | null;
}) {
  const { formatMessage } = useIntl();

  return (
    <ComboboxRoot
      items={props.posts}
      itemToStringLabel={postLabelOf}
      onValueChange={props.onChange}
      value={props.selected}
    >
      <ComboboxInput
        label={formatMessage({ defaultMessage: 'Poste' })}
        placeholder={formatMessage({ defaultMessage: 'Rechercher un poste' })}
      />
      <ComboboxContent>
        <ComboboxEmpty>
          {formatMessage({ defaultMessage: 'Aucun poste ne correspond à la recherche' })}
        </ComboboxEmpty>
        <ComboboxList>
          {(post: CallForApplicationsPost) => (
            <ComboboxItem className="flex justify-between gap-4" key={post.id} value={post}>
              <span>{postLabelOf(post)}</span>
              <span className="text-(--text-mention-grey)">
                <FormattedMessage
                  defaultMessage="{count, plural, one {# candidature} other {# candidatures}}"
                  values={{ count: post.applicationCount }}
                />
              </span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </ComboboxRoot>
  );
}

/** the applications received for one post of the call, chosen among its posts when it has more than one */
export function PostApplications(props: { callId: string }) {
  const { data, isError } = useCallForApplicationsPostsQuery(props.callId);
  const [postId, setPostId] = useQueryState('poste', parseAsString);
  const posts = data?.items ?? [];
  // an address can name a post the call no longer has: nothing is chosen then
  const selected = posts.length === 1 ? posts[0]! : (posts.find((post) => post.id === postId) ?? null);

  if (isError) {
    return (
      <p className="fr-mb-0 text-sm text-(--text-default-error)">
        <FormattedMessage defaultMessage="Les postes de l'appel n'ont pas pu être chargés. Réessayez plus tard." />
      </p>
    );
  }
  if (!data) return null;

  return (
    <div className="flex flex-col gap-4">
      {posts.length > 1 && (
        <div className="max-w-xl">
          <PostSelector
            onChange={(post) => void setPostId(post?.id ?? null)}
            posts={posts}
            selected={selected}
          />
        </div>
      )}
      {selected ? (
        <PostApplicationsTable callId={props.callId} postId={selected.id} postLabel={postLabelOf(selected)} />
      ) : (
        <p className="fr-mb-0 text-sm text-(--text-mention-grey)">
          {posts.length === 0 ? (
            <FormattedMessage defaultMessage="L'appel ne vise aucun poste" />
          ) : (
            <FormattedMessage defaultMessage="Choisissez un poste pour voir ses candidatures" />
          )}
        </p>
      )}
    </div>
  );
}
