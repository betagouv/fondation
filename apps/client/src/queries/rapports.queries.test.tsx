import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as $api from '@api/sdk';

import { membreKeys } from './membres.queries';
import { useUpdateRapportMutation } from './rapports.queries';

describe('useUpdateRapportMutation', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reloads the counts of the membre home once the state of a rapport changes', async () => {
    vi.spyOn($api.rapports, 'updateRapport').mockResolvedValue(
      {} as Awaited<ReturnType<typeof $api.rapports.updateRapport>>,
    );
    const listMembreSessions = vi.fn().mockResolvedValue(null);
    const client = new QueryClient({
      defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
    });
    const { result } = renderHook(
      () => ({
        sessions: useQuery({
          queryFn: listMembreSessions,
          queryKey: membreKeys.listMembreGdsSessions({ userId: 'membre' }),
        }),
        update: useUpdateRapportMutation('rapport'),
      }),
      { wrapper: (props) => <QueryClientProvider client={client}>{props.children}</QueryClientProvider> },
    );
    await waitFor(() => expect(result.current.sessions.isSuccess).toBe(true));

    await act(() => result.current.update.mutateAsync({ status: 'IN_PROGRESS' }));

    await waitFor(() => expect(listMembreSessions).toHaveBeenCalledTimes(2));
  });

  it('forgets the former saves of a rapport but the last text, however many were sent', async () => {
    vi.spyOn($api.rapports, 'updateRapport').mockResolvedValue(
      {} as Awaited<ReturnType<typeof $api.rapports.updateRapport>>,
    );
    const client = new QueryClient();
    const { result } = renderHook(() => useUpdateRapportMutation('rapport'), {
      wrapper: (props) => <QueryClientProvider client={client}>{props.children}</QueryClientProvider>,
    });

    for (const text of ['<p>A</p>', '<p>Av</p>', '<p>Avis</p>']) {
      await act(() => result.current.mutateAsync({ text }));
    }
    await act(() => result.current.mutateAsync({ status: 'IN_PROGRESS' }));

    expect(
      client
        .getMutationCache()
        .getAll()
        .map((save) => save.state.variables),
    ).toEqual([{ text: '<p>Avis</p>' }, { status: 'IN_PROGRESS' }]);
  });

  it('sends the text as the comment of the rapport, and the status alone without a text', async () => {
    const updateRapport = vi
      .spyOn($api.rapports, 'updateRapport')
      .mockResolvedValue({} as Awaited<ReturnType<typeof $api.rapports.updateRapport>>);
    const client = new QueryClient();
    const { result } = renderHook(() => useUpdateRapportMutation('rapport'), {
      wrapper: (props) => <QueryClientProvider client={client}>{props.children}</QueryClientProvider>,
    });

    await act(() => result.current.mutateAsync({ text: '<p>Avis</p>' }));
    await act(() => result.current.mutateAsync({ status: 'IN_PROGRESS' }));

    expect(updateRapport.mock.calls.map(([options]) => JSON.stringify(options.body))).toEqual([
      '{"comment":"<p>Avis</p>"}',
      '{"status":"IN_PROGRESS"}',
    ]);
  });
});
