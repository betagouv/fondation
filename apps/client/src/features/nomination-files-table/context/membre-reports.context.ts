import { createContext, useContext } from 'react';

import { MembreReports } from './membre-reports';

/** @internal */
export const MembreReportsContext = createContext(null as unknown as MembreReports);

export function useMembreReports(): MembreReports {
  const ctx = useContext(MembreReportsContext);
  if (!ctx) throw new Error(`unknown context "MembreReportsContext"`);

  return ctx;
}
