import clsx from 'clsx';
import { parseAsString, parseAsStringLiteral, useQueryState } from 'nuqs';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FormattedMessage } from 'react-intl';

import { LoadFailure } from '@/shared/ui/load-failure';
import {
  LISTED_CANDIDATURE_STATUSES,
  type ListedCandidatureStatus,
  useCandidatureStatusQuery,
  useAppelACandidaturesPostesQuery,
} from '@queries/appels-a-candidatures.queries';

import { AppliedPostesNavigation } from './AppliedPostesNavigation';
import { PosteCandidaturesTable } from './PosteCandidaturesTable';
import { PosteSelector } from './PosteSelector';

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

export function PosteCandidatures(props: { appelId: string }) {
  const { data, isError, isFetching, refetch } = useAppelACandidaturesPostesQuery(props.appelId);
  const [posteId, setPosteId] = useQueryState('poste', parseAsString);
  const [candidatureId, setCandidatureId] = useQueryState('candidature', parseAsString);
  const [status, setStatus] = useQueryState(
    'statut',
    parseAsStringLiteral(LISTED_CANDIDATURE_STATUSES).withDefault('ACTIVE'),
  );
  const groups = data?.groups ?? [];
  const postes = groups.flatMap((group) => group.postes);
  const firstPoste = postes.find((poste) => poste.hasCandidatures) ?? postes[0];
  // a refresh that reorders the postes must not change the one being read
  const [openingPosteId, setOpeningPosteId] = useState<string>();
  if (openingPosteId === undefined && firstPoste) setOpeningPosteId(firstPoste.id);
  // an address can name a poste the appel no longer has
  const selected =
    postes.find((poste) => poste.id === posteId) ??
    postes.find((poste) => poste.id === openingPosteId) ??
    firstPoste;

  useSwitchToLinkedCandidatureStatus({
    appelId: props.appelId,
    candidatureId,
    onStatusChange: setStatus,
    status,
  });

  const selectedId = selected?.id;
  const openCandidature = useCallback(
    (next: string | null) => {
      // the poste an appel opens on can change: the address names it
      if (next && selectedId) void setPosteId(selectedId);
      void setCandidatureId(next);
    },
    [selectedId, setCandidatureId, setPosteId],
  );

  // another status or poste closes the panel and would lose the comment being typed
  const isCommentUnsaved = useRef(false);
  const changeUnsaved = useCallback((isUnsaved: boolean) => {
    isCommentUnsaved.current = isUnsaved;
  }, []);

  const changeStatus = useCallback(
    (next: ListedCandidatureStatus) => {
      if (isCommentUnsaved.current) return;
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

  const changePoste = (next: string) => {
    if (isCommentUnsaved.current) return;
    void setPosteId(next);
    void setCandidatureId(null);
  };
  const isPanelOpen = candidatureId !== null;
  const isNavigationShown = postes.length > 1 && !isPanelOpen;

  return (
    <div
      className={clsx(
        'grid w-full grid-cols-[minmax(0,1fr)] items-start gap-x-6 transition-[width] duration-300 ease-out',
        isPanelOpen && 'md:w-[52%]',
        isNavigationShown &&
          'lg:grid-cols-[17rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] xl:grid-cols-[24rem_minmax(0,1fr)]',
      )}
    >
      {postes.length > 1 && (
        <>
          <div className={clsx('[&_.fr-input-group]:mb-0!', isPanelOpen && 'mb-4')}>
            <PosteSelector groups={groups} onChange={changePoste} selected={selected} />
          </div>
          {isNavigationShown && (
            <AppliedPostesNavigation
              className="my-4 lg:row-start-2 lg:mb-0"
              groups={groups}
              onChange={changePoste}
              selectedId={selected.id}
            />
          )}
        </>
      )}
      {postes.length === 1 && <p className="fr-mb-3v font-bold text-(--text-title-grey)">{selected.label}</p>}
      <PosteCandidaturesTable
        appelId={props.appelId}
        className={clsx(isNavigationShown && 'lg:col-start-2 lg:row-[1/span_2] lg:pt-8')}
        onOpenCandidature={openCandidature}
        onStatusChange={changeStatus}
        onUnsavedChange={changeUnsaved}
        openedCandidatureId={candidatureId}
        posteId={selected.id}
        posteLabel={selected.label}
        status={status}
      />
    </div>
  );
}
