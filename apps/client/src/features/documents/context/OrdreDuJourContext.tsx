import { createContext, useContext } from 'react';

import type { OrdreDuJourContextType } from './OrdreDuJourContext.types';

export const OrdreDuJourContext = createContext<OrdreDuJourContextType | null>(null);
export function useOrdreDuJour(): OrdreDuJourContextType {
  const ctx = useContext(OrdreDuJourContext);
  if (!ctx) throw new Error('useOrdreDuJour must be used within OrdreDuJourProvider');

  return ctx;
}
