import { createContext, useContext } from 'react';

import type { ProcesVerbalContextType } from './ProcesVerbalContext.types';

export const ProcesVerbalContext = createContext<ProcesVerbalContextType | null>(null);

export function useProcesVerbal(): ProcesVerbalContextType {
  const ctx = useContext(ProcesVerbalContext);
  if (!ctx) throw new Error('useProcesVerbal must be used within ProcesVerbalProvider');
  return ctx;
}
