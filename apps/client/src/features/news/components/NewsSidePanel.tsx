import Button from '@codegouvfr/react-dsfr/Button';
import { useCallback, useState } from 'react';
import { FormattedMessage } from 'react-intl';

import { useNewsPanel } from '../context/news-panel.context';
import { useLoadMoreOnScroll } from '@/shared/hooks/useLoadMoreOnScroll';
import { LoadFailure } from '@/shared/ui/load-failure';
import { SidePanel } from '@/shared/ui/side-panel';
import { dateOnlyToIso } from '@/utils/date-only.util';
import { useInfiniteNewsEditionsQuery } from '@queries/news.queries';

import { NewsEdition } from './NewsEdition';

export const NEWS_SIDE_PANEL_ID = 'news-side-panel';
const NEWS_TITLE_ID = 'news-side-panel-title';

export function NewsSidePanel() {
  const { close, isOpen } = useNewsPanel();

  return (
    <SidePanel
      ariaLabelledBy={NEWS_TITLE_ID}
      header={
        <h2 className="fr-h5 fr-mb-0 pl-4" id={NEWS_TITLE_ID}>
          <FormattedMessage defaultMessage="Nouveautés" />
        </h2>
      }
      id={NEWS_SIDE_PANEL_ID}
      onClose={close}
      open={isOpen}
    >
      <NewsEditions isOpen={isOpen} />
    </SidePanel>
  );
}

/** stays mounted once closed, so that the panel slides out with its content */
function NewsEditions(props: { isOpen: boolean }) {
  const {
    data: editions,
    error,
    fetchNextPage,
    hasNextPage,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    refetch,
  } = useInfiniteNewsEditionsQuery({
    enabled: props.isOpen,
  });
  const loadMoreOnScroll = useLoadMoreOnScroll({ fetchNextPage, isFetchingNextPage, isFetchNextPageError });

  // the button would otherwise keep the focus below the editions it adds, or lose it with the last page
  const [firstShownMoreIndex, setFirstShownMoreIndex] = useState<number>();
  const showMore = async (shownCount: number) => {
    if (isFetchingNextPage) return;
    const result = await fetchNextPage();
    if (result.isSuccess) setFirstShownMoreIndex(shownCount);
  };
  const focusFirstShownMore = useCallback((title: HTMLHeadingElement | null) => {
    title?.focus();
    setFirstShownMoreIndex(undefined);
  }, []);

  if (!editions) {
    if (!error) return null;

    return (
      <LoadFailure
        isRetrying={isFetching}
        message={<FormattedMessage defaultMessage="Les nouveautés n'ont pas pu être chargées" />}
        onRetry={() => void refetch()}
      />
    );
  }

  if (editions.length === 0)
    return (
      <p className="fr-mb-0">
        <FormattedMessage defaultMessage="Aucune nouveauté pour le moment." />
      </p>
    );

  return (
    <div className="flex flex-col gap-12">
      {editions.map((edition, index) => (
        <NewsEdition
          edition={edition}
          key={dateOnlyToIso(edition.publishedOn)}
          titleRef={index === firstShownMoreIndex ? focusFirstShownMore : undefined}
        />
      ))}
      {hasNextPage && (
        <div className="flex flex-col items-center">
          {/* the closed panel slides out but stays within the margin of the observer */}
          {props.isOpen && <div className="self-stretch" ref={loadMoreOnScroll} />}
          {/* stays in the panel: a screen reader only announces the changes of a live region already there */}
          <p className={isFetchNextPageError ? 'fr-mb-2v' : 'fr-sr-only'} role="status">
            {isFetchNextPageError && (
              <FormattedMessage defaultMessage="Les éditions précédentes n'ont pas pu être chargées" />
            )}
          </p>
          {/* an explicit control for assistive technologies, which do not always scroll.
              The same button retries: replaced, it would lose the focus, as it would once disabled */}
          <Button
            className="aria-disabled:cursor-not-allowed aria-disabled:text-(--text-disabled-grey) aria-disabled:shadow-[inset_0_0_0_1px_var(--border-disabled-grey)]"
            nativeButtonProps={isFetchingNextPage ? { 'aria-disabled': true } : undefined}
            onClick={() => void showMore(editions.length)}
            priority="secondary"
          >
            {isFetchNextPageError ? (
              <FormattedMessage defaultMessage="Réessayer" />
            ) : (
              <FormattedMessage defaultMessage="Voir les éditions précédentes" />
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
