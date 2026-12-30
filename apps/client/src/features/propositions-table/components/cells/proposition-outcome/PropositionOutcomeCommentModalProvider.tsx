import { useCallback, useMemo, type ReactNode } from 'react';

import type { PropositionOutcomeEnum } from '@/shared/enums/proposition-outcome.enum';
import { useAwaitableModal } from '@/shared/hooks/useAwaitableModal';

import {
  type CurrentOutcome,
  type OutcomeCommentEvent,
  OutcomeCommentModalContext,
} from './OutcomeCommentModalContext';
import { PropositionOutcomeCommentModal } from './PropositionOutcomeCommentModal';

type OutcomeCommentQuestion = { current: CurrentOutcome; outcome: PropositionOutcomeEnum };

export function PropositionOutcomeCommentModalProvider(props: { children: ReactNode }) {
  const { answer, ask, forget, state } = useAwaitableModal<OutcomeCommentQuestion, OutcomeCommentEvent>({
    type: 'drop',
  });

  const waitForOutcomeComment = useCallback(
    (outcome: PropositionOutcomeEnum, current: CurrentOutcome) => ask({ current, outcome }),
    [ask],
  );

  const value = useMemo(() => ({ waitForOutcomeComment }), [waitForOutcomeComment]);

  return (
    <OutcomeCommentModalContext value={value}>
      {state.status !== 'idle' && (
        <PropositionOutcomeCommentModal
          current={state.question.current}
          key={state.id}
          onClosed={forget}
          onComment={(value) => answer({ type: 'comment', value })}
          onDrop={() => answer({ type: 'drop' })}
          open={state.status === 'asking'}
          outcome={state.question.outcome}
        />
      )}

      {props.children}
    </OutcomeCommentModalContext>
  );
}
