import clsx from 'clsx';
import { createContext, type ReactNode, useContext, useLayoutEffect, useState } from 'react';
import { NavLink } from 'react-router';

import { useQueryKeepingClick } from './useQueryKeepingClick';

const MergesIntoBannerContext = createContext(false);

/**
 * tabs set on the top edge of the table they switch. The current one merges into its header or into the light grey
 * banner under them that stays with the tabs on scroll
 */
export function AttachedLinkTabs(props: { ariaLabel: string; banner?: ReactNode; children: ReactNode }) {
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

  return (
    <div
      className="sticky top-(--fondation-table-header-top) z-3 bg-(--background-default-grey)"
      ref={setSticky}
    >
      <nav aria-label={props.ariaLabel}>
        <MergesIntoBannerContext value={props.banner !== undefined}>
          <ul className="fr-m-0 fr-p-0 flex min-h-9 w-full list-none gap-1">{props.children}</ul>
        </MergesIntoBannerContext>
      </nav>
      {props.banner}
    </div>
  );
}

export function AttachedLinkTab(props: {
  count?: number;
  countClassName?: string;
  /** keeps the query of the page, where nuqs writes the filters of a table without telling the router */
  keepsQuery?: boolean;
  label: string;
  to: string;
}) {
  const onClick = useQueryKeepingClick(props);
  const mergesIntoBanner = useContext(MergesIntoBannerContext);

  return (
    <li className="fr-p-0 flex flex-auto">
      <NavLink
        className={({ isActive }) =>
          clsx(
            'fr-px-4v fr-py-2v flex w-full items-center justify-center gap-2 bg-none! text-sm leading-5 font-medium whitespace-nowrap no-underline!',
            isActive
              ? [
                  'relative z-3 -mb-px border-x border-t border-(--border-contrast-grey) text-(--text-active-blue-france)',
                  mergesIntoBanner ? 'bg-(--background-alt-grey)!' : 'bg-(--background-contrast-grey)!',
                ]
              : 'bg-(--background-action-low-blue-france)! text-(--text-action-high-blue-france) hover:bg-(--background-action-low-blue-france-hover)!',
          )
        }
        onClick={onClick}
        to={props.to}
      >
        {({ isActive }) => (
          <>
            {props.label}
            {Number.isFinite(props.count) && (
              <span
                className={clsx(
                  'inline-flex h-5 min-w-5 items-center justify-center rounded px-1.5 text-xs',
                  props.countClassName
                    ? ['font-bold', props.countClassName]
                    : [
                        'font-normal text-(--text-mention-grey)',
                        // a shade darker on the grey of the current tab, where the off-white would hardly show
                        isActive ? 'bg-(--background-contrast-grey-hover)' : 'bg-(--background-alt-grey)',
                      ],
                )}
              >
                {props.count}
              </span>
            )}
          </>
        )}
      </NavLink>
    </li>
  );
}
