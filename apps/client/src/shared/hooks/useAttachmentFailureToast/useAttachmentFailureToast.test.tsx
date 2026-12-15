import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { defineMessages, IntlProvider, type MessageDescriptor } from 'react-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FailureReason } from '@/shared/hooks/useRequestFailure';
import { failureWith } from '@/test-utils/http-failure';

import { useAttachmentFailureToast } from './useAttachmentFailureToast';

const error = vi.fn();

vi.mock('@/shared/ui/toast', () => ({
  useToasts: () => ({ error }),
}));

const LOCKED = defineMessages({ forbidden: { defaultMessage: "Le rapport n'est plus modifiable." } });

function renderUseAttachmentFailureToast(reasons?: Partial<Record<FailureReason, MessageDescriptor>>) {
  return renderHook(() => useAttachmentFailureToast(reasons), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <IntlProvider defaultLocale="fr" locale="fr">
        {children}
      </IntlProvider>
    ),
  }).result.current;
}

describe('useAttachmentFailureToast', () => {
  beforeEach(() => error.mockClear());

  it('tells the attachment is missing, without suggesting to retry', () => {
    renderUseAttachmentFailureToast()('download', 'courrier.pdf', failureWith(404));

    expect(error).toHaveBeenCalledWith({
      description: 'La pièce jointe est introuvable. Prévenez le support (code 404).',
      title: 'Le téléchargement de "courrier.pdf" a échoué',
    });
  });

  it('tells a download took too long', () => {
    renderUseAttachmentFailureToast()('download', 'courrier.pdf', new DOMException('', 'TimeoutError'));

    expect(error).toHaveBeenCalledWith({
      description:
        'Le serveur a mis trop de temps à répondre. Réessayez et prévenez le support si cela persiste.',
      title: 'Le téléchargement de "courrier.pdf" a échoué',
    });
  });

  it('names the files an upload failed for', () => {
    renderUseAttachmentFailureToast()('upload', 'avis.pdf, rapport.pdf', failureWith(400));

    expect(error).toHaveBeenCalledWith({
      description: 'Réessayez et prévenez le support si cela persiste (code 400).',
      title: 'L\'ajout de "avis.pdf, rapport.pdf" a échoué',
    });
  });

  it('tells why an upload is forbidden in the words of the caller, without suggesting to retry', () => {
    renderUseAttachmentFailureToast(LOCKED)('upload', 'avis.pdf', failureWith(403));

    expect(error).toHaveBeenCalledWith({
      description: "Le rapport n'est plus modifiable.",
      title: 'L\'ajout de "avis.pdf" a échoué',
    });
  });

  it('suggests to retry any other failure of an opening', () => {
    renderUseAttachmentFailureToast()('open', 'courrier.pdf', failureWith(500));

    expect(error).toHaveBeenCalledWith({
      description: 'Réessayez et prévenez le support si cela persiste (code 500).',
      title: 'L\'ouverture de "courrier.pdf" a échoué',
    });
  });
});
