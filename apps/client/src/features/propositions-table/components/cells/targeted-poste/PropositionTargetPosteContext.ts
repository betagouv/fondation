import { createContext, useContext } from 'react';

import type { SessionProposition } from '@queries/nomination-sessions.queries';

type PropositionTargetPosteContextType = {
  open: (proposition: SessionProposition) => void;
};

/** @internal */
export const PropositionTargetPosteContext = createContext<PropositionTargetPosteContextType | null>(null);

export function usePropositionTargetPosteModal() {
  const context = useContext(PropositionTargetPosteContext);
  if (!context)
    throw new Error('usePropositionTargetPosteModal must be used within PropositionTargetPosteProvider');

  return context;
}
