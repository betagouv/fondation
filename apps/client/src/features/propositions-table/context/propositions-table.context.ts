import { createContext, useContext } from 'react';

import type { FormationEnum } from '@/shared/enums/formation.enum';
import type { DetailedNominationSessionDto } from '@api/types';

export type SessionOutcome = DetailedNominationSessionDto['outcomes'][number];

type PropositionsTableContextType = {
  canManage: boolean;
  formation: FormationEnum;
  outcomes: readonly SessionOutcome[];
  sessionId: string;
};

export const PropositionsTableContext = createContext<PropositionsTableContextType>(
  null as unknown as PropositionsTableContextType,
);

export function usePropositionsTable(): PropositionsTableContextType {
  const ctx = useContext(PropositionsTableContext);
  if (!ctx) throw new Error(`Unknown PropositionsTableContext`);

  return ctx;
}
