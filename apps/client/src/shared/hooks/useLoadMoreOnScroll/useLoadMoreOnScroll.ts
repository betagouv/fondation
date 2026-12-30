import { useCallback } from 'react';

/**
 * loads the next page once the element comes within 200px of the viewport, then observes it again: an observer only
 * reports changes. It stops once a page fails, or it would ask for it again and again
 *
 * @warning the observed element stays empty: a browser scrolls a focused element into view, which would load the next
 * page under the focus
 */
export function useLoadMoreOnScroll({
  fetchNextPage,
  isFetchingNextPage,
  isFetchNextPageError,
}: {
  fetchNextPage: () => unknown;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
}) {
  return useCallback(
    (element: HTMLElement | null) => {
      if (!element || isFetchingNextPage || isFetchNextPageError) return;

      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) fetchNextPage();
        },
        { rootMargin: '200px' },
      );
      observer.observe(element);
      return () => observer.disconnect();
    },
    [fetchNextPage, isFetchingNextPage, isFetchNextPageError],
  );
}
