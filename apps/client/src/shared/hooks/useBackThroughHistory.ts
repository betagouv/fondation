import type { MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';

/** set by a link from a parent to its child: "Retour" goes back through the history so the parent keeps its filters */
export const FROM_PARENT = { fromParent: true } as const;

/** goes up to the parent like the breadcrumb: back through the history only when coming from the parent */
export function useBackThroughHistory() {
  const location = useLocation();
  const navigate = useNavigate();
  const fromParent = (location.state as { fromParent?: boolean } | null)?.fromParent === true;

  return {
    goBack: (parent: string) => void (fromParent ? navigate(-1) : navigate(parent, { replace: true })),
    /** the link still opens the parent in a new tab */
    onBackLinkClick: (event: MouseEvent<HTMLAnchorElement>) => {
      if (!fromParent) return;
      event.preventDefault();
      void navigate(-1);
    },
  };
}
