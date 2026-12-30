import { createContext, useContext } from 'react';

import type { IssuePropositionEnum } from '@/shared/enums/issue-proposition.enum';

export type IssueCommentEvent = { type: 'drop' } | { type: 'comment'; value: string | null };

export type CurrentIssue = { comment: string | null; issue: IssuePropositionEnum | null };

type IssueCommentDialogContextType = {
  waitForIssueComment: (issue: IssuePropositionEnum, current: CurrentIssue) => Promise<IssueCommentEvent>;
};

/** @internal */
export const IssueCommentModalContext = createContext<IssueCommentDialogContextType | null>(null);

export function useIssueCommentDialog() {
  const context = useContext(IssueCommentModalContext);
  if (!context)
    throw new Error('useIssueCommentDialog must be used within IssuePropositionCommentModalProvider');

  return context;
}
