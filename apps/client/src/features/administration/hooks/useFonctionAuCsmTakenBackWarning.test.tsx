import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useFonctionAuCsmHoldersQuery } from '@/queries/administration.queries';
import * as $api from '@api/sdk';

import { useFonctionAuCsmTakenBackWarning } from './useFonctionAuCsmTakenBackWarning';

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

describe('useFonctionAuCsmTakenBackWarning', () => {
  beforeEach(() => {
    vi.spyOn($api.administration, 'listFonctionAuCsmHolders').mockResolvedValue({
      data: {
        items: [
          {
            holder: {
              id: 'holder',
              name: 'Isabelle GAUTHIER',
              nextRole: { id: 'MEMBRE_SIEGE', label: 'Membre du siège' },
            },
            role: { id: 'PRESIDENT_SIEGE', label: 'Présidente de la formation du siège' },
          },
        ],
      },
    } as unknown as Awaited<ReturnType<typeof $api.administration.listFonctionAuCsmHolders>>);
  });

  it('names the holder of the fonction au CSM and the role they keep', async () => {
    const { result } = renderHook(
      () => useFonctionAuCsmTakenBackWarning('PRESIDENT_SIEGE', { enabled: true }),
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
        fonctionAuCsmHolders: useFonctionAuCsmHoldersQuery({ enabled: true }),
        warning: useFonctionAuCsmTakenBackWarning('PRESIDENT_SIEGE', { enabled: true, userId: 'holder' }),
      }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.fonctionAuCsmHolders.isSuccess).toBe(true));
    expect(result.current.warning).toBeUndefined();
  });
});
