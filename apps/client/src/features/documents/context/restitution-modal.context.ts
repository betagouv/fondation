import { createContext, useContext } from 'react';

export type NoticeDeRestitutionARestituer = {
  name: string;
  noticeDeRestitutionId: string;
  startTime: { hours: number; minutes: number };
};

type RestitutionModalContextType = {
  restituerNoticesDeRestitution: (noticesDeRestitution: readonly NoticeDeRestitutionARestituer[]) => void;
};

/** @internal */
export const RestitutionModalContext = createContext<RestitutionModalContextType | null>(null);

export function useRestitutionModal() {
  const context = useContext(RestitutionModalContext);
  if (!context) throw new Error('useRestitutionModal must be used within a RestitutionModalProvider');

  return context;
}
