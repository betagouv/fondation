import { useLayoutEffect, useState } from 'react';

/** gives the table under the tabs their height: its header sticks right below them */
export function useAttachedTabsHeight() {
  const [sticky, setSticky] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const parent = sticky?.parentElement;
    if (!sticky || !parent) return;

    const measure = () =>
      parent.style.setProperty(
        '--fondation-attached-tabs-height',
        `${sticky.getBoundingClientRect().height}px`,
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(sticky);

    return () => {
      observer.disconnect();
      parent.style.removeProperty('--fondation-attached-tabs-height');
    };
  }, [sticky]);

  return setSticky;
}
