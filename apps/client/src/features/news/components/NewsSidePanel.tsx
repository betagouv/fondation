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
        <div className="flex justify-center" ref={loadMoreOnScroll}>
          {/* an explicit control for assistive technologies, which do not always scroll */}
          <Button
            disabled={isFetchingNextPage}
            onClick={() => void showMore(editions.length)}
            priority="secondary"
          >
            <FormattedMessage defaultMessage="Voir les éditions précédentes" />
          </Button>
        </div>
      )}
    </div>
  );
}
