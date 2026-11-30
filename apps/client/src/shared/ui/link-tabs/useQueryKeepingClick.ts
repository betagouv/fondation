import type { MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';

/** follows a tab with the query of the page, where nuqs writes the filters of a table without telling the router */
export function useQueryKeepingClick(props: { keepsQuery?: boolean; to: string }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (!props.keepsQuery || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    // replaces the entry, as Link does, when the tab is already the current one
    void navigate({ pathname: props.to, search: window.location.search }, { replace: pathname === props.to });
  };
}
