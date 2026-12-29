import clsx from 'clsx';
import { parseAsString, parseAsStringLiteral, useQueryState } from 'nuqs';
import { useCallback, useEffect, useState } from 'react';
import { FormattedMessage } from 'react-intl';

import { LoadFailure } from '@/shared/ui/load-failure';
import {
  LISTED_CANDIDATURE_STATUSES,
  type ListedCandidatureStatus,
  useCandidatureStatusQuery,
  useAppelACandidaturesPostsQuery,
} from '@queries/appels-a-candidatures.queries';

import { AppliedPostsNavigation } from './AppliedPostsNavigation';
import { PostCandidaturesTable } from './PostCandidaturesTable';
import { PostSelector } from './PostSelector';

/** a linked candidature may have been withdrawn or closed since: the tabs follow its status */
function useSwitchToLinkedCandidatureStatus(props: {
  appelId: string;
  candidatureId: string | null;
  onStatusChange: (status: ListedCandidatureStatus) => void;
  status: ListedCandidatureStatus;
}) {
  const { candidatureId, onStatusChange, status } = props;
  const [linkedId] = useState(candidatureId);
  const { data: linkedStatus } = useCandidatureStatusQuery({
    appelId: props.appelId,
    candidatureId: linkedId,
  });

  useEffect(() => {
    if (linkedStatus && candidatureId === linkedId && status !== 'ALL' && status !== linkedStatus)
      onStatusChange(linkedStatus);
  }, [linkedId, linkedStatus, candidatureId, onStatusChange, status]);
}

export function PostCandidatures(props: { appelId: string }) {
  const { data, isError, isFetching, refetch } = useAppelACandidaturesPostsQuery(props.appelId);
  const [postId, setPostId] = useQueryState('poste', parseAsString);
  const [candidatureId, setCandidatureId] = useQueryState('candidature', parseAsString);
  const [status, setStatus] = useQueryState(
    'statut',
    parseAsStringLiteral(LISTED_CANDIDATURE_STATUSES).withDefault('ACTIVE'),
  );
  const groups = data?.groups ?? [];
  const posts = groups.flatMap((group) => group.posts);
  const firstPost = posts.find((post) => post.hasCandidatures) ?? posts[0];
  // a refresh that reorders the posts must not change the one being read
  const [openingPostId, setOpeningPostId] = useState<string>();
  if (openingPostId === undefined && firstPost) setOpeningPostId(firstPost.id);
  // an address can name a post the appel no longer has
  const selected =
    posts.find((post) => post.id === postId) ?? posts.find((post) => post.id === openingPostId) ?? firstPost;

  useSwitchToLinkedCandidatureStatus({
    appelId: props.appelId,
    candidatureId,
    onStatusChange: setStatus,
    status,
  });

  const selectedId = selected?.id;
  const openCandidature = useCallback(
    (next: string | null) => {
      // the post an appel opens on can change: the address names it
      if (next && selectedId) void setPostId(selectedId);
      void setCandidatureId(next);
    },
    [selectedId, setCandidatureId, setPostId],
  );

  // the candidature opened may not have the status chosen
  const changeStatus = useCallback(
    (next: ListedCandidatureStatus) => {
      void setStatus(next);
      void setCandidatureId(null);
    },
    [setCandidatureId, setStatus],
  );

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
  if (!selected) {
    return (
      <p className="fr-mb-0 text-sm text-(--text-mention-grey)">
        <FormattedMessage defaultMessage="L'appel ne vise aucun poste" />
      </p>
    );
  }

  const changePost = (next: string) => {
    void setPostId(next);
    void setCandidatureId(null);
  };
  const isPanelOpen = candidatureId !== null;
  const isNavigationShown = posts.length > 1 && !isPanelOpen;

  return (
    <div
      className={clsx(
        'grid w-full grid-cols-[minmax(0,1fr)] items-start gap-x-6 transition-[width] duration-300 ease-out',
        // the side panel covers the rest
        isPanelOpen && 'md:w-[52%]',
        isNavigationShown &&
          'lg:grid-cols-[17rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] xl:grid-cols-[24rem_minmax(0,1fr)]',
      )}
    >
      {posts.length > 1 && (
        <>
          <div className={clsx('[&_.fr-input-group]:mb-0!', isPanelOpen && 'mb-4')}>
            <PostSelector groups={groups} onChange={changePost} selected={selected} />
          </div>
          {isNavigationShown && (
            <AppliedPostsNavigation
              className="my-4 lg:row-start-2 lg:mb-0"
              groups={groups}
              onChange={changePost}
              selectedId={selected.id}
            />
          )}
        </>
      )}
      {posts.length === 1 && <p className="fr-mb-3v font-bold text-(--text-title-grey)">{selected.label}</p>}
      <PostCandidaturesTable
        appelId={props.appelId}
        // the padding lines the tabs up with the field
        className={clsx(isNavigationShown && 'lg:col-start-2 lg:row-[1/span_2] lg:pt-8')}
        onOpenCandidature={openCandidature}
        onStatusChange={changeStatus}
        openedCandidatureId={candidatureId}
        postId={selected.id}
        postLabel={selected.label}
        status={status}
      />
    </div>
  );
}
