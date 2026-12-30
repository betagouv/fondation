import React, { useContext } from 'react';

import type { Override } from '@/utils/types.util';
import type { DetailedSyntheseDto } from '@api/types';

type SyntheseContextType = {
  canWriteSynthese: boolean;
  nominationFileId: string;
  sessionId: string;
  synthese: DetailedSyntheseDto | null;
};

export const SyntheseContext = React.createContext<SyntheseContextType>(
  null as unknown as SyntheseContextType,
);

export function useSynthese(): Override<SyntheseContextType, { synthese: DetailedSyntheseDto }> {
  return useContext(SyntheseContext) as Override<SyntheseContextType, { synthese: DetailedSyntheseDto }>;
}
