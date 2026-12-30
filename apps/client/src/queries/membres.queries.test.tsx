import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { httpAssert } from '@/utils/http-exception';
import * as $api from '@api/sdk';

import {
  useExcludedJuridictionsMutation,
  useUpdatePropositionCommentMutation,
  useWritePropositionMembreMemoMutation,
} from './membres.queries';
import { sessionKeys } from './nomination-sessions.queries';

const memo = {
  memo: 'À relire',
  propositionId: 'proposition',
  sessionId: 'session',
  userId: 'membre',
};

function renderMemoWithList() {
  const listPropositions = vi.fn().mockResolvedValue(null);
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });

  const { result } = renderHook(
    () => ({
      list: useQuery({
        queryFn: listPropositions,
        queryKey: sessionKeys.listSessionPropositions({ sessionId: memo.sessionId }),
      }),
      memo: useWritePropositionMembreMemoMutation(),
    }),
    { wrapper: (props) => <QueryClientProvider client={client}>{props.children}</QueryClientProvider> },
  );

  return { listPropositions, result };
}

describe('useExcludedJuridictionsMutation', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reloads the propositions and the one the side panel reads, which serve the conflicts', async () => {
    vi.spyOn($api.membres, 'excludeJuridictions').mockResolvedValue(
      {} as Awaited<ReturnType<typeof $api.membres.excludeJuridictions>>,
    );
    const listPropositions = vi.fn().mockResolvedValue(null);
    const detailProposition = vi.fn().mockResolvedValue(null);
    const client = new QueryClient({
      defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
    });
    const { result } = renderHook(
      () => ({
        detail: useQuery({
          queryFn: detailProposition,
          queryKey: sessionKeys.detailSessionProposition({
            propositionId: memo.propositionId,
            sessionId: memo.sessionId,
          }),
        }),
        exclude: useExcludedJuridictionsMutation({ userId: memo.userId }),
        list: useQuery({
          queryFn: listPropositions,
          queryKey: sessionKeys.listSessionPropositions({ sessionId: memo.sessionId }),
        }),
      }),
      { wrapper: (props) => <QueryClientProvider client={client}>{props.children}</QueryClientProvider> },
    );
    await waitFor(() => expect(result.current.list.isSuccess && result.current.detail.isSuccess).toBe(true));

    await act(() => result.current.exclude.mutateAsync(['CA  LYON']));

    await waitFor(() => {
      expect(listPropositions).toHaveBeenCalledTimes(2);
      expect(detailProposition).toHaveBeenCalledTimes(2);
    });
  });
});

describe('useUpdatePropositionCommentMutation', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reloads a proposition the side panel reads outside the loaded list once its comment is saved', async () => {
    vi.spyOn($api.sessions, 'updatePropositionComment').mockResolvedValue(
      {} as Awaited<ReturnType<typeof $api.sessions.updatePropositionComment>>,
    );
    const detailProposition = vi.fn().mockResolvedValue(null);
    const client = new QueryClient({
      defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
    });
    const { result } = renderHook(
      () => ({
        comment: useUpdatePropositionCommentMutation(),
        detail: useQuery({
          queryFn: detailProposition,
          queryKey: sessionKeys.detailSessionProposition({
            propositionId: memo.propositionId,
            sessionId: memo.sessionId,
          }),
        }),
      }),
      { wrapper: (props) => <QueryClientProvider client={client}>{props.children}</QueryClientProvider> },
    );
    await waitFor(() => expect(result.current.detail.isSuccess).toBe(true));

    await act(() =>
      result.current.comment.mutateAsync({
        comment: 'À compléter',
        propositionId: memo.propositionId,
        sessionId: memo.sessionId,
      }),
    );

    await waitFor(() => expect(detailProposition).toHaveBeenCalledTimes(2));
  });
});

describe('useWritePropositionMembreMemoMutation', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reloads the list when the API refuses the memo of a membre who became a rapporteur', async () => {
    // httpAssert throws by itself: the throw only tells TypeScript that the mock never returns
    vi.spyOn($api.membres, 'writePropositionMembreMemo').mockImplementation(() => {
      throw httpAssert(new Response(null, { status: 403 }));
    });
    const { listPropositions, result } = renderMemoWithList();
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));

    await act(() => result.current.memo.mutateAsync(memo).catch(() => undefined));

    expect(listPropositions).toHaveBeenCalledTimes(2);
  });

  it('reloads a proposition the side panel reads outside the loaded list once its memo is saved', async () => {
    vi.spyOn($api.membres, 'writePropositionMembreMemo').mockResolvedValue(
      {} as Awaited<ReturnType<typeof $api.membres.writePropositionMembreMemo>>,
    );
    const detailProposition = vi.fn().mockResolvedValue(null);
    const client = new QueryClient({
      defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
    });
    const { result } = renderHook(
      () => ({
        detail: useQuery({
          queryFn: detailProposition,
          queryKey: sessionKeys.detailSessionProposition({
            propositionId: memo.propositionId,
            sessionId: memo.sessionId,
          }),
        }),
        memo: useWritePropositionMembreMemoMutation(),
      }),
      { wrapper: (props) => <QueryClientProvider client={client}>{props.children}</QueryClientProvider> },
    );
    await waitFor(() => expect(result.current.detail.isSuccess).toBe(true));

    await act(() => result.current.memo.mutateAsync(memo));

    await waitFor(() => expect(detailProposition).toHaveBeenCalledTimes(2));
  });

  it('keeps the list loaded once when the memo is saved', async () => {
    vi.spyOn($api.membres, 'writePropositionMembreMemo').mockResolvedValue(
      {} as Awaited<ReturnType<typeof $api.membres.writePropositionMembreMemo>>,
    );
    const { listPropositions, result } = renderMemoWithList();
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));

    await act(() => result.current.memo.mutateAsync(memo));

    expect(listPropositions).toHaveBeenCalledTimes(1);
  });
});
