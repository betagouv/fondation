import type { MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';

/** set by a link from a parent to its child: "Retour" goes back through the history so the parent keeps its filters */
export const FROM_PARENT = { backThroughHistory: true } as const;

/** set by a link to a page from elsewhere than its parent, such as the vivier of a poste to an appel: "Retour" comes back to it */
export const BACK_TO_REFERRER = { backThroughHistory: true } as const;

/** goes up to the parent like the breadcrumb: back through the history only when a link asked for it */
export function useBackThroughHistory() {
  const location = useLocation();
  const navigate = useNavigate();
  const backThroughHistory =
    (location.state as { backThroughHistory?: boolean } | null)?.backThroughHistory === true;

  return {
    goBack: (parent: string) =>
      void (backThroughHistory ? navigate(-1) : navigate(parent, { replace: true })),
    /** the link still opens the parent in a new tab */
    onBackLinkClick: (event: MouseEvent<HTMLAnchorElement>) => {
      if (!backThroughHistory) return;
      event.preventDefault();
      void navigate(-1);
    },
  };
}
