import clsx from 'clsx';
import { parseAsString, parseAsStringLiteral, useQueryState } from 'nuqs';
import { useCallback, useEffect, useState } from 'react';
import { FormattedMessage } from 'react-intl';

import { LoadFailure } from '@/shared/ui/load-failure';
import {
  LISTED_APPLICATION_STATUSES,
  type ListedApplicationStatus,
  useApplicationStatusQuery,
  useAppelACandidaturesPostsQuery,
} from '@queries/appels-a-candidatures.queries';

import { AppliedPostsNavigation } from './AppliedPostsNavigation';
import { PostApplicationsTable } from './PostApplicationsTable';
import { PostSelector } from './PostSelector';

/** a linked application may have been withdrawn or closed since: the tabs follow its status */
function useSwitchToLinkedApplicationStatus(props: {
  appelId: string;
  applicationId: string | null;
  onStatusChange: (status: ListedApplicationStatus) => void;
  status: ListedApplicationStatus;
}) {
  const { applicationId, onStatusChange, status } = props;
  const [linkedId] = useState(applicationId);
  const { data: linkedStatus } = useApplicationStatusQuery({
    appelId: props.appelId,
    applicationId: linkedId,
  });

  useEffect(() => {
    if (linkedStatus && applicationId === linkedId && status !== 'ALL' && status !== linkedStatus)
      onStatusChange(linkedStatus);
  }, [linkedId, linkedStatus, applicationId, onStatusChange, status]);
}

export function PostApplications(props: { appelId: string }) {
  const { data, isError, isFetching, refetch } = useAppelACandidaturesPostsQuery(props.appelId);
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
  // an address can name a post the appel no longer has
  const selected =
    posts.find((post) => post.id === postId) ?? posts.find((post) => post.id === openingPostId) ?? firstPost;

  useSwitchToLinkedApplicationStatus({
    appelId: props.appelId,
    applicationId,
    onStatusChange: setStatus,
    status,
  });

  const selectedId = selected?.id;
  const openApplication = useCallback(
    (next: string | null) => {
      // the post an appel opens on can change: the address names it
      if (next && selectedId) void setPostId(selectedId);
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
      <PostApplicationsTable
        appelId={props.appelId}
        // the padding lines the tabs up with the field
        className={clsx(isNavigationShown && 'lg:col-start-2 lg:row-[1/span_2] lg:pt-8')}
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
