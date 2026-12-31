import { useCallback, useMemo, type ReactNode } from 'react';

import type { IssuePropositionEnum } from '@/shared/enums/issue-proposition.enum';
import { useAwaitableModal } from '@/shared/hooks/useAwaitableModal';

import {
  type CurrentIssue,
  type IssueCommentEvent,
  IssueCommentModalContext,
} from './IssueCommentModalContext';
import { IssuePropositionCommentModal } from './IssuePropositionCommentModal';

type IssueCommentQuestion = { current: CurrentIssue; issue: IssuePropositionEnum };

export function IssuePropositionCommentModalProvider(props: { children: ReactNode }) {
  const { answer, ask, forget, state } = useAwaitableModal<IssueCommentQuestion, IssueCommentEvent>({
    type: 'drop',
  });

  const waitForIssueComment = useCallback(
    (issue: IssuePropositionEnum, current: CurrentIssue) => ask({ current, issue }),
    [ask],
  );

  const value = useMemo(() => ({ waitForIssueComment }), [waitForIssueComment]);

  return (
    <IssueCommentModalContext value={value}>
      {state.status !== 'idle' && (
        <IssuePropositionCommentModal
          current={state.question.current}
          issue={state.question.issue}
          key={state.id}
          onClosed={forget}
          onComment={(value) => answer({ type: 'comment', value })}
          onDrop={() => answer({ type: 'drop' })}
          open={state.status === 'asking'}
        />
      )}

      {props.children}
    </IssueCommentModalContext>
  );
}
