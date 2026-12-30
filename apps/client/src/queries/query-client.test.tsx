import { QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useAutosave } from '@/shared/hooks/useAutosave';
import { ToastProvider } from '@/shared/ui/toast';
import { failureWith } from '@/test-utils/http-failure';
import { httpAssert } from '@/utils/http-exception';
import * as $api from '@api/sdk';

import { useLogout, usePasswordLogin, useUser } from './auth.queries';
import { sessionKeys } from './nomination-sessions.queries';
import { queryClient } from './query-client';
import { syntheseMutationKeys, useWriteSyntheseMutation } from './synthese.queries';

const SYNTHESE = { nominationFileId: 'file-1', sessionId: 'session-1' };
const TEXT = '<p>Parcours solide</p>';

function introspectionOf(userId: string) {
  return {
    data: {
      displayedRole: { label: 'Secrétariat général' },
      firstName: 'Camille',
      gender: 'FEMALE',
      isAdmin: false,
      isImpersonated: false,
      lastName: 'Durand',
      userId,
    },
  } as never;
}

/** a synthèse written by `userId`, with the means to log out and to log in again by password */
async function renderSyntheseWrittenBy(userId: string) {
  vi.spyOn($api.auth, 'introspectSession').mockResolvedValue(introspectionOf(userId));
  vi.spyOn($api.auth, 'login').mockResolvedValue({} as never);
  vi.spyOn($api.auth, 'logout').mockResolvedValue({} as never);
  const { result } = renderHook(
    () => {
      const { mutateAsync } = useWriteSyntheseMutation(SYNTHESE);
      return {
        login: usePasswordLogin(),
        logout: useLogout(),
        session: useUser(),
        synthese: useAutosave({
          failureTitle: "La synthèse n'a pas pu être enregistrée",
          mutateAsync,
          mutationKey: syntheseMutationKeys.write(SYNTHESE),
        }),
      };
    },
    {
      wrapper: (props) => (
        <IntlProvider defaultLocale="fr" locale="fr">
          <QueryClientProvider client={queryClient}>
            <ToastProvider>{props.children}</ToastProvider>
          </QueryClientProvider>
        </IntlProvider>
      ),
    },
  );
  await waitFor(() => expect(result.current.session.user?.id).toBe(userId));

  return {
    logInAs: async (nextUserId: string) => {
      vi.spyOn($api.auth, 'introspectSession').mockResolvedValue(introspectionOf(nextUserId));
      await act(() =>
        result.current.login.mutateAsync({ email: 'membre@example.fr', password: 'secret-de-test' }),
      );
      await waitFor(() => expect(result.current.session.user?.id).toBe(nextUserId));
    },
    logOut: () => act(() => result.current.logout.mutateAsync()),
    result,
    write: (text: string) => act(() => result.current.synthese.save({ text })),
  };
}

describe('queryClient', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    queryClient.clear();
  });

  it('keeps nothing the API answered to a user who logged out', async () => {
    const { logOut } = await renderSyntheseWrittenBy('user-1');
    queryClient.setQueryData(['veilleDesPostes'], { updatedBy: 'Sophie BERNARD' });

    await logOut();

    expect(queryClient.getQueryData(['veilleDesPostes'])).toBeUndefined();
  });

  it('reloads the open nomination file when the API refuses a mutation', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const detailsNominationFile = vi.fn().mockResolvedValue(null);

    const { result } = renderHook(
      () => ({
        details: useQuery({
          queryFn: detailsNominationFile,
          queryKey: sessionKeys.detailSessionNominationFile({
            nominationFileId: 'nomination-file',
            sessionId: 'session',
          }),
        }),
        mutation: useMutation({
          mutationFn: async () => httpAssert(new Response(null, { status: 409 })),
        }),
      }),
      {
        wrapper: (props) => <QueryClientProvider client={queryClient}>{props.children}</QueryClientProvider>,
      },
    );
    await waitFor(() => expect(result.current.details.isSuccess).toBe(true));

    await act(() => result.current.mutation.mutateAsync().catch(() => undefined));

    expect(detailsNominationFile).toHaveBeenCalledTimes(2);
  });

  it('shows another account logged in after a log out nothing of a text the former one did not save', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn($api.syntheses, 'writeSynthese').mockRejectedValue(failureWith(500));
    const { logInAs, logOut, result, write } = await renderSyntheseWrittenBy('sg-a');
    await write(TEXT);
    expect(result.current.synthese.unsavedText).toBe(TEXT);

    await logOut();
    await logInAs('sg-b');

    expect(result.current.synthese.unsavedText).toBeUndefined();
    expect(result.current.synthese.status).toBe('saved');
  });

  describe('when the session expires while a text is being written', () => {
    async function writeTillTheSessionExpires() {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.spyOn($api.syntheses, 'writeSynthese').mockRejectedValue(failureWith(401));
      const synthese = await renderSyntheseWrittenBy('sg-a');
      vi.spyOn($api.auth, 'introspectSession').mockImplementation(
        async () => httpAssert(new Response(null, { status: 401 })) as never,
      );
      await synthese.write(TEXT);
      await waitFor(() => expect(synthese.result.current.session.user).toBeNull());
      return synthese;
    }

    it('gives the text back to its writer logged in again, told not saved, to be sent again', async () => {
      const { logInAs, result } = await writeTillTheSessionExpires();

      await logInAs('sg-a');

      expect(result.current.synthese.unsavedText).toBe(TEXT);
      expect(result.current.synthese.status).toBe('failed');

      const writeSynthese = vi.mocked($api.syntheses.writeSynthese).mockResolvedValue({} as never);
      act(() => result.current.synthese.retry?.());

      await waitFor(() => expect(result.current.synthese.status).toBe('saved'));
      // the save that met the expired session, then the one sent again
      expect(writeSynthese).toHaveBeenCalledTimes(2);
    });

    it('shows another account logged in nothing of it', async () => {
      const { logInAs, result } = await writeTillTheSessionExpires();

      await logInAs('sg-b');

      expect(result.current.synthese.unsavedText).toBeUndefined();
      expect(result.current.synthese.status).toBe('saved');
    });
  });
});
