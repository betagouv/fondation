import { createContext, type ReactNode, useContext } from 'react';
import { NavLink } from 'react-router';

import { ATTACHED_TABS_STICKY_CLASS_NAME, AttachedTabCount, attachedTabClassName } from './attached-tab';
import { useAttachedTabsHeight } from './useAttachedTabsHeight';
import { useQueryKeepingClick } from './useQueryKeepingClick';

const MergesIntoBannerContext = createContext(false);

/**
 * tabs set on the top edge of the table they switch. The current one merges into its header or into the light grey
 * banner under them that stays with the tabs on scroll
 */
export function AttachedLinkTabs(props: { ariaLabel: string; banner?: ReactNode; children: ReactNode }) {
  const stickyRef = useAttachedTabsHeight();

  return (
    <div className={ATTACHED_TABS_STICKY_CLASS_NAME} ref={stickyRef}>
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
        className={({ isActive }) => attachedTabClassName({ isActive, mergesIntoBanner })}
        onClick={onClick}
        to={props.to}
      >
        {({ isActive }) => (
          <>
            {props.label}
            <AttachedTabCount className={props.countClassName} count={props.count} isActive={isActive} />
          </>
        )}
      </NavLink>
    </li>
  );
}
