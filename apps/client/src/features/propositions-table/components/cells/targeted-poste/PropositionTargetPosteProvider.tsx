import { useCallback, useMemo, useState, type PropsWithChildren } from 'react';

import type { SessionProposition } from '@queries/nomination-sessions.queries';

import { PropositionTargetPosteContext } from './PropositionTargetPosteContext';
import { PropositionTargetPosteModal } from './PropositionTargetPosteModal';

type TargetPosteState =
  | { proposition: SessionProposition; status: 'closing' }
  | { proposition: SessionProposition; status: 'open' }
  | { status: 'idle' };

export function PropositionTargetPosteProvider(props: PropsWithChildren<{ sessionId: string }>) {
  const [state, setState] = useState<TargetPosteState>({ status: 'idle' });

  const open = useCallback(
    (proposition: SessionProposition) => setState({ proposition, status: 'open' }),
    [],
  );

  const close = useCallback(
    () =>
      setState((current) =>
        current.status === 'open' ? { proposition: current.proposition, status: 'closing' } : current,
      ),
    [],
  );

  const value = useMemo(() => ({ open }), [open]);

  return (
    <PropositionTargetPosteContext value={value}>
      {state.status !== 'idle' && (
        <PropositionTargetPosteModal
          key={state.proposition.id}
          onClose={close}
          onClosed={() =>
            setState((current) => (current.status === 'closing' ? { status: 'idle' } : current))
          }
          open={state.status === 'open'}
          proposition={state.proposition}
          sessionId={props.sessionId}
        />
      )}

      {props.children}
    </PropositionTargetPosteContext>
  );
}
