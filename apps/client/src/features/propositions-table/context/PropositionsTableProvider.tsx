import { useMemo, type PropsWithChildren } from 'react';

import type { FormationEnum } from '@/shared/enums/formation.enum';

import { PropositionsTableContext, type SessionIssue } from './propositions-table.context';

export function PropositionsTableProvider(
  props: PropsWithChildren<{
    canManage?: boolean;
    formation: FormationEnum;
    issues: readonly SessionIssue[];
    sessionId: string;
  }>,
) {
  const ctx = useMemo(
    () => ({
      canManage: props.canManage !== false,
      formation: props.formation,
      issues: props.issues,
      sessionId: props.sessionId,
    }),
    [props.canManage, props.formation, props.issues, props.sessionId],
  );

  return <PropositionsTableContext value={ctx}>{props.children}</PropositionsTableContext>;
}
