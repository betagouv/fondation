import type { MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';

/** a page opened from an address goes to its parent */
export function useBackThroughHistory() {
  const location = useLocation();
  const navigate = useNavigate();
  const hasHistory = location.key !== 'default';

  return {
    goBack: (parent: string) => void (hasHistory ? navigate(-1) : navigate(parent, { replace: true })),
    /** the link still opens the parent in a new tab */
    onBackLinkClick: (event: MouseEvent<HTMLAnchorElement>) => {
      if (!hasHistory) return;
      event.preventDefault();
      void navigate(-1);
    },
  };
}
