import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as $api from '@api/sdk';

import {
  useAttachUnrecognisedMagistratEmailMutation,
  useDetachMagistratEmailMutation,
  useMagistratEmailsQuery,
} from './magistrats.queries';

/** the pages of Claire DUBOIS and of Agnès MARTIN who shares her LOLFI address */
function renderTwoMagistratPages() {
  const list = vi
    .spyOn($api.magistrats, 'listMagistratEmails')
    .mockResolvedValue({ data: { items: [] } } as never);
  vi.spyOn($api.magistrats, 'attachUnrecognisedMagistratEmail').mockResolvedValue({} as never);
  vi.spyOn($api.magistrats, 'detachMagistratEmail').mockResolvedValue({} as never);
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  const claire = { magistratId: 'magistrat-1', magistratName: 'Claire DUBOIS' };
  const { result } = renderHook(
    () => ({
      agnes: useMagistratEmailsQuery({ magistratId: 'magistrat-2' }),
      attach: useAttachUnrecognisedMagistratEmailMutation(),
      claire: useMagistratEmailsQuery(claire),
      detach: useDetachMagistratEmailMutation(claire),
    }),
    { wrapper: (props) => <QueryClientProvider client={client}>{props.children}</QueryClientProvider> },
  );
  const reloadsOf = (magistratId: string) =>
    list.mock.calls.filter(([options]) => options?.path.magistratId === magistratId).length;
  return { reloadsOf, result };
}

describe('magistrat emails', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reloads both pages sharing an address once it is attached', async () => {
    const { reloadsOf, result } = renderTwoMagistratPages();
    await waitFor(() => expect(result.current.agnes.isSuccess && result.current.claire.isSuccess).toBe(true));

    await act(() => result.current.attach.mutateAsync({ id: 'email-1', magistratId: 'magistrat-1' }));

    await waitFor(() => expect([reloadsOf('magistrat-1'), reloadsOf('magistrat-2')]).toEqual([2, 2]));
  });

  it('reloads both pages sharing an address once it is detached', async () => {
    const { reloadsOf, result } = renderTwoMagistratPages();
    await waitFor(() => expect(result.current.agnes.isSuccess && result.current.claire.isSuccess).toBe(true));

    await act(() => result.current.detach.mutateAsync('attached-1'));

    await waitFor(() => expect([reloadsOf('magistrat-1'), reloadsOf('magistrat-2')]).toEqual([2, 2]));
  });
});
