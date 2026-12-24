import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { HttpException } from '../utils/http-exception';
import { tabImpersonation } from '../utils/tab-impersonation';
import { withValidationError } from '../utils/validation-error';
import * as $api from '@api/sdk';
import type { DetailedUserResponseDto } from '@api/types';

export type SessionUser = Pick<
  DetailedUserResponseDto,
  | 'canListDeactivatedMembers'
  | 'canManageMagistratEmails'
  | 'canManageApiClients'
  | 'canManageTechnicalAccounts'
  | 'displayedRole'
  | 'email'
  | 'firstName'
  | 'formation'
  | 'gender'
  | 'hasUnreadNews'
  | 'isAdmin'
  | 'isImpersonated'
  | 'lastName'
  | 'passwordChange'
  | 'role'
> & { civility: string; id: string };

export const authKeys = {
  introspectSession: () => ['introspectSession'],
  openIdProviders: () => ['auth', 'openidProviders'],
};

function introspectSession(): Promise<SessionUser | null> {
  const wasImpersonated = !!tabImpersonation.id;
  return $api.auth
    .introspectSession()
    .then(({ data }): SessionUser | null =>
      data
        ? {
            canListDeactivatedMembers: data.canListDeactivatedMembers,
            canManageMagistratEmails: data.canManageMagistratEmails,
            canManageApiClients: data.canManageApiClients,
            canManageTechnicalAccounts: data.canManageTechnicalAccounts,
            civility: `${data.gender === 'FEMALE' ? 'Madame' : 'Monsieur'} ${data.lastName.toUpperCase()}`,
            displayedRole: data.displayedRole,
            email: data.email,
            firstName: data.firstName,
            formation: data.formation,
            gender: data.gender,
            hasUnreadNews: data.hasUnreadNews,
            id: data.userId,
            isAdmin: data.isAdmin,
            isImpersonated: data.isImpersonated,
            lastName: data.lastName,
            passwordChange: data.passwordChange,
            role: data.role,
          }
        : null,
    )
    .catch((err) => {
      if (!(err instanceof HttpException && err.statusCode === 401)) throw err;
      // the impersonation of the tab just ended: the admin's own session may still hold
      return wasImpersonated ? introspectSession() : null;
    });
}

export const sessionQueryOptions = queryOptions({
  queryFn: introspectSession,
  queryKey: authKeys.introspectSession(),
  refetchOnWindowFocus: false,
  // hasUnreadNews does not need a shorter delay: news are only published by a release, whose API
  // answers with a new X-App-Version, and AppVersion reloads the page at the next navigation
  staleTime: 10 * 60 * 1_000,
});

export const useUser = () => {
  const { data, ...query } = useQuery(sessionQueryOptions);

  return { ...query, user: data };
};

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => $api.auth.logout(),
    onSuccess: () => {
      tabImpersonation.forget();
      // the texts not saved are kept for their writer only: the next account in the tab must neither see nor send them
      queryClient.getMutationCache().clear();
      queryClient.getQueryCache().clear();
    },
  });
}

export function usePasswordLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: { email: string; password: string }) => {
      // btoa only takes Latin-1 characters, while the server reads the credentials in UTF-8
      const credentials = new TextEncoder().encode(`${body.email}:${body.password}`);
      const authorization = btoa(String.fromCharCode(...credentials));
      return $api.auth.login({ headers: { authorization: `Basic ${authorization}` } });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: authKeys.introspectSession() }),
  });
}

export function useChangePasswordMutation() {
  return useMutation({
    mutationFn: (body: { currentPassword: string; newPassword: string }) =>
      withValidationError(() => $api.auth.changePassword({ body })),
  });
}

export function useImpersonateMutation(props: { userId: string }) {
  return useMutation({
    mutationFn: () =>
      $api.auth.impersonate({ path: { userId: props.userId }, throwOnError: true }).then(({ data }) => data),
  });
}

export function usePrepareOpenIdLoginMutation(props: { provider: string }) {
  return useMutation({
    mutationFn: () => $api.auth.prepareOpenIdRequest({ path: { provider: props.provider } }),
  });
}

const MINUTES = 1_000 * 60;
export function useListOpenIdProvidersQuery() {
  return useQuery({
    queryFn: () => $api.auth.listOpenIdProviders().then(({ data = null }) => data),
    queryKey: authKeys.openIdProviders(),
    staleTime: 10 * MINUTES,
  });
}
