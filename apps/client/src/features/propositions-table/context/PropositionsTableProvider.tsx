import { useMemo, type PropsWithChildren } from 'react';

import type { FormationEnum } from '@/shared/enums/formation.enum';

import { PropositionsTableContext, type SessionOutcome } from './propositions-table.context';

export function PropositionsTableProvider(
  props: PropsWithChildren<{
    canManage?: boolean;
    formation: FormationEnum;
    outcomes: readonly SessionOutcome[];
    sessionId: string;
  }>,
) {
  const ctx = useMemo(
    () => ({
      canManage: props.canManage !== false,
      formation: props.formation,
      outcomes: props.outcomes,
      sessionId: props.sessionId,
    }),
    [props.canManage, props.formation, props.outcomes, props.sessionId],
  );

  return <PropositionsTableContext value={ctx}>{props.children}</PropositionsTableContext>;
}
