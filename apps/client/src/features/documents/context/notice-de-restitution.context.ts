import { createContext, useContext } from 'react';

import type { NoticeDeRestitutionContextType } from './notice-de-restitution.type';

/** @internal */
export const NoticeDeRestitutionContext = createContext(null as unknown as NoticeDeRestitutionContextType);

export function useNoticeDeRestitution(): NoticeDeRestitutionContextType {
  const ctx = useContext(NoticeDeRestitutionContext);
  if (!ctx) throw new Error(`Unknown NoticeDeRestitutionContext`);

  return ctx;
}
