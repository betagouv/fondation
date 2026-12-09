import { useCallback } from 'react';

/**
 * Callback ref for an element at the end of a list: loads the next page once it comes within 200px of the viewport.
 * Observes again once a page is loaded: the end of the list may still be in view, and an observer only reports changes.
 * Stops once a page fails: an observer reports at once an end of the list still in view, which would ask for it again and again.
 * @warning the observed element stays empty: a browser scrolls a focused element into view, which would load the next page under the focus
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
