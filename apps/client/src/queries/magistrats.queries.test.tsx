import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as $api from '@api/sdk';

import {
  useAttachUnrecognisedMagistratEmailMutation,
  useMagistratAttachedEmailsQuery,
} from './magistrats.queries';

describe('useAttachUnrecognisedMagistratEmailMutation', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reloads the addresses of the magistrat page once an address is attached to it', async () => {
    const sectionProps = {
      magistratId: 'magistrat-1',
      magistratName: 'Claire DUBOIS',
      professionalEmail: 'claire.dubois@justice.fr',
    };
    const list = vi
      .spyOn($api.magistrats, 'listMagistratAttachedEmails')
      .mockResolvedValue({ data: { items: [] } } as never);
    vi.spyOn($api.magistrats, 'attachUnrecognisedMagistratEmail').mockResolvedValue({} as never);
    const client = new QueryClient({
      defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
    });
    const { result } = renderHook(
      () => ({
        attach: useAttachUnrecognisedMagistratEmailMutation(),
        emails: useMagistratAttachedEmailsQuery(sectionProps),
      }),
      { wrapper: (props) => <QueryClientProvider client={client}>{props.children}</QueryClientProvider> },
    );
    await waitFor(() => expect(result.current.emails.isSuccess).toBe(true));

    await act(() => result.current.attach.mutateAsync({ id: 'email-1', magistratId: 'magistrat-1' }));

    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
  });
});
