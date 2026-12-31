import { createContext, useContext } from 'react';

export type AttachmentTarget = { propositionId: string; sessionId: string };

type AddPropositionAttachmentModalContextType = {
  open: (target: AttachmentTarget) => void;
};

/** @internal */
export const AddPropositionAttachmentModalContext =
  createContext<AddPropositionAttachmentModalContextType | null>(null);

export function useAddPropositionAttachmentModal() {
  const ctx = useContext(AddPropositionAttachmentModalContext);
  if (!ctx)
    throw new Error(
      'useAddPropositionAttachmentModal must be used within AddPropositionAttachmentModalProvider',
    );

  return ctx;
}
