import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { failureWith } from '@/test-utils/http-failure';

import { useExportFailure } from './useExportFailure';

const error = vi.fn();

vi.mock('@/shared/ui/toast', () => ({
  useToasts: () => ({ error }),
}));

function renderUseExportFailure() {
  return renderHook(() => useExportFailure(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <IntlProvider defaultLocale="fr" locale="fr">
        {children}
      </IntlProvider>
    ),
  }).result.current;
}

describe('useExportFailure', () => {
  beforeEach(() => error.mockClear());

  it('asks to reload the page when what is exported no longer exists, without suggesting to retry', () => {
    renderUseExportFailure()(failureWith(404));

    expect(error).toHaveBeenCalledWith({
      description: "Ce que vous exportez n'existe plus. Rechargez la page.",
      title: "L'export n'a pas pu être téléchargé",
    });
  });

  it('suggests to retry any other failure', () => {
    renderUseExportFailure()(failureWith(500));

    expect(error).toHaveBeenCalledWith({
      description: 'Réessayez et prévenez le support si cela persiste.',
      title: "L'export n'a pas pu être téléchargé",
    });
  });
});
