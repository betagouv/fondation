import clsx from 'clsx';
import { useCallback, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { useSecondBreadcrumbLinkOffset } from '@/shared/hooks/useSecondBreadcrumbLinkOffset';

export function DocumentScreen(props: {
  actions?: ReactNode;
  backLink?: ReactNode;
  breadcrumb?: ReactNode;
  children: ReactNode;
  notices?: ReactNode;
  /** what the document belongs to above a title set as on its page */
  overline?: ReactNode;
  title: ReactNode;
  tone?: 'default' | 'alt';
}) {
  const [barHeight, setBarHeight] = useState(0);
  const breadcrumbRef = useRef<HTMLDivElement>(null);
  const titleOffset = useSecondBreadcrumbLinkOffset(breadcrumbRef);

  const measureBar = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setBarHeight(entry.contentRect.height));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      className={clsx('flex min-h-svh flex-col', { 'bg-(--background-alt-grey)': props.tone === 'alt' })}
      style={{ '--document-bar-offset': `${barHeight}px` } as CSSProperties}
    >
      {/* the breadcrumb and the bar stay on white whatever the tone: only the document sits on the grey */}
      {props.breadcrumb && (
        <div className="fr-pt-8v bg-(--background-default-grey)">
          <div className="fr-container [&_.fr-breadcrumb]:mb-0" ref={breadcrumbRef}>
            {props.breadcrumb}
          </div>
        </div>
      )}
      <div
        className="sticky top-(--fondation-banner-height) z-20 border-x-0 border-t-0 border-b border-solid border-(--border-default-grey) bg-(--background-default-grey)"
        ref={measureBar}
      >
        <div
          className={clsx(
            'fr-pb-9v fr-container flex',
            props.overline
              ? 'items-start gap-x-6 pt-6'
              : 'fr-pt-9v flex-wrap items-end justify-between gap-x-8 gap-y-4',
          )}
        >
          <div
            className={clsx(
              'flex',
              props.overline ? 'min-w-0 flex-1 items-start' : 'flex-wrap items-end gap-x-8 gap-y-4',
            )}
          >
            {props.backLink &&
              (props.overline ? (
                // the title starts under the second link of the breadcrumb as on the detail pages
                <div className="fr-pr-8v min-w-fit shrink-0" style={{ width: titleOffset || undefined }}>
                  {props.backLink}
                </div>
              ) : (
                <div className="shrink-0 self-start">{props.backLink}</div>
              ))}
            {props.overline ? (
              <div className="min-w-0">
                <p className="fr-mb-0 fr-text--lg pb-3 font-medium text-(--text-title-blue-france)">
                  {props.overline}
                </p>
                <h1 className="fr-h4 fr-mb-0 max-w-3xl">{props.title}</h1>
              </div>
            ) : (
              <h1 className="fr-h3 fr-mb-0">{props.title}</h1>
            )}
          </div>
          {props.actions && (
            <div className={clsx('flex items-center', props.overline ? 'shrink-0 gap-3' : 'flex-wrap gap-2')}>
              {props.actions}
            </div>
          )}
        </div>
        <div className="flex w-full flex-col *:empty:hidden">{props.notices}</div>
      </div>
      <div className="fr-container fr-mt-6v fr-pb-6v mx-auto flex w-full max-w-7xl flex-1 items-start gap-3">
        {props.children}
      </div>
    </div>
  );
}
