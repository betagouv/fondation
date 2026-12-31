import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useFonctionsAuCsmAttribueesQuery } from '@/queries/administration.queries';
import * as $api from '@api/sdk';

import { useFonctionAuCsmDejaAttribueeWarning } from './useFonctionAuCsmDejaAttribueeWarning';

function wrapper(props: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={client}>
      <IntlProvider defaultLocale="fr" locale="fr">
        {props.children}
      </IntlProvider>
    </QueryClientProvider>
  );
}

describe('useFonctionAuCsmDejaAttribueeWarning', () => {
  beforeEach(() => {
    vi.spyOn($api.administration, 'listFonctionsAuCsmAttribuees').mockResolvedValue({
      data: {
        items: [
          {
            role: { id: 'PRESIDENT_SIEGE', label: 'Présidente de la formation du siège' },
            user: {
              id: 'user',
              name: 'Isabelle GAUTHIER',
              nextRole: { id: 'MEMBRE_SIEGE', label: 'Membre du siège' },
            },
          },
        ],
      },
    } as unknown as Awaited<ReturnType<typeof $api.administration.listFonctionsAuCsmAttribuees>>);
  });

  it('names the holder of the fonction au CSM and the role they keep', async () => {
    const { result } = renderHook(
      () => useFonctionAuCsmDejaAttribueeWarning('PRESIDENT_SIEGE', { enabled: true }),
      {
        wrapper,
      },
    );

    await waitFor(() =>
      expect(result.current).toBe(
        'Isabelle GAUTHIER perdra la fonction de Présidente de la formation du siège et deviendra Membre du siège.',
      ),
    );
  });

  it('stays silent when the role is given back to its holder', async () => {
    const { result } = renderHook(
      () => ({
        fonctionsAuCsmAttribuees: useFonctionsAuCsmAttribueesQuery({ enabled: true }),
        warning: useFonctionAuCsmDejaAttribueeWarning('PRESIDENT_SIEGE', { enabled: true, userId: 'user' }),
      }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.fonctionsAuCsmAttribuees.isSuccess).toBe(true));
    expect(result.current.warning).toBeUndefined();
  });
});
