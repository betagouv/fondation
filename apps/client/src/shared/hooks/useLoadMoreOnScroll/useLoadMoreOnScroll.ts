import { useCallback } from 'react';

/**
 * Callback ref for an element at the end of a list: loads the next page once it comes within 200px of the viewport.
 * Observes again once a page is loaded: the end of the list may still be in view, and an observer only reports changes.
 */
export function useLoadMoreOnScroll({
  fetchNextPage,
  isFetchingNextPage,
}: {
  fetchNextPage: () => unknown;
  isFetchingNextPage: boolean;
}) {
  return useCallback(
    (element: HTMLElement | null) => {
      if (!element || isFetchingNextPage) return;

      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) fetchNextPage();
        },
        { rootMargin: '200px' },
      );
      observer.observe(element);
      return () => observer.disconnect();
    },
    [fetchNextPage, isFetchingNextPage],
  );
}
