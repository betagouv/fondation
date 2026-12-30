import { createContext, useContext } from 'react';

import { MembreRapports } from './membre-rapports';

/** @internal */
export const MembreRapportsContext = createContext(null as unknown as MembreRapports);

export function useMembreRapports(): MembreRapports {
  const ctx = useContext(MembreRapportsContext);
  if (!ctx) throw new Error(`unknown context "MembreRapportsContext"`);

  return ctx;
}
