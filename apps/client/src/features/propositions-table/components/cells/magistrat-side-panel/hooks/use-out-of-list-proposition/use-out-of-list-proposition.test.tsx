import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import type { PropsWithChildren } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { makeSessionPropositionList } from '@/test-utils/factories/session-proposition.factory';
import * as $api from '@api/sdk';

import { useOutOfListProposition } from './use-out-of-list-proposition.hook';

const SESSION_ID = 'session-1';
const loadedPropositions = makeSessionPropositionList(['a', 'b']);
const [outOfListProposition] = makeSessionPropositionList(['z']);

function detailSpy(proposition: (typeof loadedPropositions)[number] | null) {
  return vi
    .spyOn($api.sessions, 'detailProposition')
    .mockResolvedValue({ data: proposition } as Awaited<ReturnType<typeof $api.sessions.detailProposition>>);
}

function renderUseOutOfListProposition(options: {
  fetchNextPage?: () => void;
  isFiltered?: boolean;
  isListPending?: boolean;
  proposition?: string;
}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const fetchNextPage = options.fetchNextPage ?? vi.fn();

  return renderHook(
    () =>
      useOutOfListProposition({
        fetchNextPage,
        isFiltered: options.isFiltered ?? false,
        isListPending: options.isListPending ?? false,
        propositions: loadedPropositions,
        sessionId: SESSION_ID,
      }),
    {
      wrapper: ({ children }: PropsWithChildren) => (
        <NuqsTestingAdapter
          hasMemory
          searchParams={options.proposition ? `?dossier=${options.proposition}` : ''}
        >
          <QueryClientProvider client={client}>{children}</QueryClientProvider>
        </NuqsTestingAdapter>
      ),
    },
  );
}

describe('useOutOfListProposition', () => {
  afterEach(() => vi.restoreAllMocks());

  it('serves nothing without a deep link', () => {
    const detail = detailSpy(outOfListProposition!);

    const { result } = renderUseOutOfListProposition({});

    expect(result.current).toEqual({ isResolving: false, proposition: null });
    expect(detail).not.toHaveBeenCalled();
  });

  it('leaves a proposition held by the loaded rows to the list', () => {
    const detail = detailSpy(outOfListProposition!);

    const { result } = renderUseOutOfListProposition({ proposition: 'a' });

    expect(result.current).toEqual({ isResolving: false, proposition: null });
    expect(detail).not.toHaveBeenCalled();
  });

  it('resolves a proposition the loaded rows do not hold', async () => {
    const detail = detailSpy(outOfListProposition!);

    const { result } = renderUseOutOfListProposition({ proposition: 'z' });

    expect(result.current.isResolving).toBe(true);
    await waitFor(() => expect(result.current.proposition?.id).toBe('z'));
    expect(detail).toHaveBeenCalledWith({
      path: { propositionId: 'z', sessionId: SESSION_ID },
    });
  });

  it('waits for the list before resolving anything', () => {
    const detail = detailSpy(outOfListProposition!);

    const { result } = renderUseOutOfListProposition({ isListPending: true, proposition: 'z' });

    expect(result.current).toEqual({ isResolving: true, proposition: null });
    expect(detail).not.toHaveBeenCalled();
  });

  it('asks the table for its next page until it holds the resolved proposition', async () => {
    detailSpy(outOfListProposition!);
    const fetchNextPage = vi.fn();

    const { result } = renderUseOutOfListProposition({ fetchNextPage, proposition: 'z' });

    await waitFor(() => expect(result.current.proposition?.id).toBe('z'));
    expect(fetchNextPage).toHaveBeenCalled();
  });

  it('leaves the table alone when the filters are what keep the proposition out', async () => {
    detailSpy(outOfListProposition!);
    const fetchNextPage = vi.fn();

    const { result } = renderUseOutOfListProposition({ fetchNextPage, isFiltered: true, proposition: 'z' });

    await waitFor(() => expect(result.current.proposition?.id).toBe('z'));
    expect(fetchNextPage).not.toHaveBeenCalled();
  });

  it('leaves the table alone while no proposition is resolved', async () => {
    detailSpy(null);
    const fetchNextPage = vi.fn();

    const { result } = renderUseOutOfListProposition({ fetchNextPage, proposition: 'z' });

    await waitFor(() => expect(result.current.isResolving).toBe(false));
    expect(result.current.proposition).toBeNull();
    expect(fetchNextPage).not.toHaveBeenCalled();
  });
});
