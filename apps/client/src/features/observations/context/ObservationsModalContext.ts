import { createContext, useContext } from 'react';

import { type Observation } from '@queries/observations.queries';

export type ActiveProposition = { sessionId: string; id: string; name: string };
/** propositions of one session that receive the same observation, named after their proposed magistrat */
export type ActivePropositions = { items: readonly { id: string; name: string }[]; sessionId: string };

type ObservationsModalContextType = {
  createOnPropositions: (propositions: ActivePropositions) => void;
  edit: (observation: Observation, proposition: ActiveProposition) => void;
  open: (proposition: ActiveProposition, mode?: 'view' | 'create') => void;
  requestDelete: (observation: Observation, proposition: ActiveProposition) => void;
};

/** @internal */
export const ObservationsModalContext = createContext<ObservationsModalContextType | null>(null);

export function useObservationsModal() {
  const ctx = useContext(ObservationsModalContext);
  if (!ctx) throw new Error('useObservationsModal must be used within ObservationsModalProvider');
  return ctx;
}
