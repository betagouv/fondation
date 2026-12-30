import { createContext, useContext } from 'react';

import type { SessionNominationFile } from '@queries/nomination-sessions.queries';

type NominationFileTargetPosteContextType = {
  open: (nominationFile: SessionNominationFile) => void;
};

/** @internal */
export const NominationFileTargetPosteContext = createContext<NominationFileTargetPosteContextType | null>(
  null,
);

export function useNominationFileTargetPosteModal() {
  const context = useContext(NominationFileTargetPosteContext);
  if (!context)
    throw new Error(
      'useNominationFileTargetPosteModal must be used within NominationFileTargetPosteProvider',
    );

  return context;
}
