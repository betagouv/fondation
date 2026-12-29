import { useOutletContext } from 'react-router';

import { SessionAuditionsTable } from '@/features/transparence/components/auditions/SessionAuditionsTable';

import type { MembreSessionOutletContext } from './membre-session-outlet-context.type';

export function MembreAuditionsTab() {
  const { filtersSlot, session, toolbarSlot } = useOutletContext<MembreSessionOutletContext>();

  return (
    <SessionAuditionsTable
      canManage={false}
      context="membre"
      filtersSlot={filtersSlot}
      formation={session.formation}
      outcomes={session.outcomes}
      sessionId={session.id}
      toolbarSlot={toolbarSlot}
    />
  );
}
