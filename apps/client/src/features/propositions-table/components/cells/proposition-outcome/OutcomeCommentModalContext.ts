import { createContext, useContext } from 'react';

import type { PropositionOutcomeEnum } from '@/shared/enums/proposition-outcome.enum';

export type OutcomeCommentEvent = { type: 'drop' } | { type: 'comment'; value: string | null };

export type CurrentOutcome = { comment: string | null; outcome: PropositionOutcomeEnum | null };

type OutcomeCommentDialogContextType = {
  waitForOutcomeComment: (
    outcome: PropositionOutcomeEnum,
    current: CurrentOutcome,
  ) => Promise<OutcomeCommentEvent>;
};

/** @internal */
export const OutcomeCommentModalContext = createContext<OutcomeCommentDialogContextType | null>(null);

export function useOutcomeCommentDialog() {
  const context = useContext(OutcomeCommentModalContext);
  if (!context)
    throw new Error('useOutcomeCommentDialog must be used within PropositionOutcomeCommentModalProvider');

  return context;
}
