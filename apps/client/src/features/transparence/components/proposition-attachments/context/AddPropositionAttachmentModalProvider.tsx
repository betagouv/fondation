import { useCallback, useMemo, useState, type ReactNode } from 'react';

import { AddPropositionAttachmentModal } from '../AddPropositionAttachmentModal';

import {
  AddPropositionAttachmentModalContext,
  type AttachmentTarget,
} from './AddPropositionAttachmentModalContext';

export function AddPropositionAttachmentModalProvider(props: { children: ReactNode }) {
  const [target, setTarget] = useState<AttachmentTarget | null>(null);

  const open = useCallback((target: AttachmentTarget) => setTarget(target), []);

  const value = useMemo(() => ({ open }), [open]);

  return (
    <AddPropositionAttachmentModalContext value={value}>
      <AddPropositionAttachmentModal onClose={() => setTarget(null)} target={target} />
      {props.children}
    </AddPropositionAttachmentModalContext>
  );
}
