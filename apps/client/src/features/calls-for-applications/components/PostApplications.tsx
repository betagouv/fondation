import clsx from 'clsx';
import { parseAsString, parseAsStringLiteral, useQueryState } from 'nuqs';
import { useCallback, useEffect, useState } from 'react';
import { FormattedMessage } from 'react-intl';

import { LoadFailure } from '@/shared/ui/load-failure';
import {
  LISTED_APPLICATION_STATUSES,
  type ListedApplicationStatus,
  useApplicationStatusQuery,
  useCallForApplicationsPostsQuery,
} from '@queries/calls-for-applications.queries';

import { AppliedPostsNavigation } from './AppliedPostsNavigation';
import { PostApplicationsTable } from './PostApplicationsTable';
import { PostSelector } from './PostSelector';

/** a linked application may have been withdrawn or closed since: the tabs follow its status */
function useSwitchToLinkedApplicationStatus(props: {
  applicationId: string | null;
  callId: string;
  onStatusChange: (status: ListedApplicationStatus) => void;
  status: ListedApplicationStatus;
}) {
  const { applicationId, onStatusChange, status } = props;
  const [linkedId] = useState(applicationId);
  const { data: linkedStatus } = useApplicationStatusQuery({
    applicationId: linkedId,
    callId: props.callId,
  });

  useEffect(() => {
    if (linkedStatus && applicationId === linkedId && status !== 'ALL' && status !== linkedStatus)
      onStatusChange(linkedStatus);
  }, [linkedId, linkedStatus, applicationId, onStatusChange, status]);
}

/** opens on the first post that received applications. A call with one post has neither field nor list */
export function PostApplications(props: { callId: string }) {
  const { data, isError, isFetching, refetch } = useCallForApplicationsPostsQuery(props.callId);
  const [postId, setPostId] = useQueryState('poste', parseAsString);
  const [applicationId, setApplicationId] = useQueryState('candidature', parseAsString);
  const [status, setStatus] = useQueryState(
    'statut',
    parseAsStringLiteral(LISTED_APPLICATION_STATUSES).withDefault('ACTIVE'),
  );
  const groups = data?.groups ?? [];
  const posts = groups.flatMap((group) => group.posts);
  const firstPost = posts.find((post) => post.hasApplications) ?? posts[0];
  // a refresh that reorders the posts must not change the one being read
  const [openingPostId, setOpeningPostId] = useState<string>();
  if (openingPostId === undefined && firstPost) setOpeningPostId(firstPost.id);
  // an address can name a post the call no longer has
  const selected =
    posts.find((post) => post.id === postId) ?? posts.find((post) => post.id === openingPostId) ?? firstPost;

  useSwitchToLinkedApplicationStatus({
    applicationId,
    callId: props.callId,
    onStatusChange: setStatus,
    status,
  });

  const selectedId = selected?.id;
  const openApplication = useCallback(
    (next: string | null) => {
      // the post a call opens on can change: the address names it
      if (selectedId) void setPostId(selectedId);
      void setApplicationId(next);
    },
    [selectedId, setApplicationId, setPostId],
  );

  // the application opened may not have the status chosen
  const changeStatus = useCallback(
    (next: ListedApplicationStatus) => {
      void setStatus(next);
      void setApplicationId(null);
    },
    [setApplicationId, setStatus],
  );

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
  if (!selected) {
    return (
      <p className="fr-mb-0 text-sm text-(--text-mention-grey)">
        <FormattedMessage defaultMessage="L'appel ne vise aucun poste" />
      </p>
    );
  }

  const changePost = (next: string) => {
    void setPostId(next);
    void setApplicationId(null);
  };
  const isPanelOpen = applicationId !== null;

  return (
    <div
      className={clsx(
        'grid w-full grid-cols-[minmax(0,1fr)] items-end gap-x-6 transition-[width] duration-300 ease-out',
        // the side panel covers the rest
        isPanelOpen
          ? 'md:w-[52%]'
          : posts.length > 1 && 'lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[24rem_minmax(0,1fr)]',
      )}
    >
      {posts.length > 1 && (
        <>
          <div className={clsx('[&_.fr-input-group]:mb-0!', isPanelOpen && 'mb-4')}>
            <PostSelector groups={groups} onChange={changePost} selected={selected} />
          </div>
          {!isPanelOpen && (
            <AppliedPostsNavigation
              className="my-4 self-start lg:row-start-2 lg:mb-0"
              groups={groups}
              onChange={changePost}
              selectedId={selected.id}
            />
          )}
        </>
      )}
      {posts.length === 1 && <p className="fr-mb-3v font-bold text-(--text-title-grey)">{selected.label}</p>}
      <PostApplicationsTable
        callId={props.callId}
        onOpenApplication={openApplication}
        onStatusChange={changeStatus}
        openedApplicationId={applicationId}
        postId={selected.id}
        postLabel={selected.label}
        status={status}
      />
    </div>
  );
}
