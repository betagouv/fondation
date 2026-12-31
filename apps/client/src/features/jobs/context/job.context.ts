import { createContext, useContext } from 'react';

type JobContextType = {
  selectedFileId: string | null;
  toggleFile: (id: string | null) => void;
};

/** @internal */
export const JobContext = createContext<JobContextType>(null as unknown as JobContextType);

export function useSelectedJob(): JobContextType {
  const ctx = useContext(JobContext);
  if (!ctx) throw new Error('useJobContext must be used within a JobProvider');

  return ctx;
}
