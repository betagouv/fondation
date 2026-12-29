import { useOutletContext } from 'react-router';

import { SessionAttachmentsTab } from '@/features/transparence/components/attachments/SessionAttachmentsTab';

import type { MembreSessionOutletContext } from './membre-session-outlet-context.type';

export function MembreAttachmentsTab() {
  const { filtersSlot, session, toolbarSlot } = useOutletContext<MembreSessionOutletContext>();

  return (
    <SessionAttachmentsTab
      filtersSlot={filtersSlot}
      scrollsWithPage
      sessionId={session.id}
      toolbarSlot={toolbarSlot}
    />
  );
}
