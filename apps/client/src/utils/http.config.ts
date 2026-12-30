import type { CreateClientConfig } from '../generated/api/client/types';

import { appVersion } from './app-version';
import { httpAssert } from './http-exception';
import { IMPERSONATION_HEADER, tabImpersonation } from './tab-impersonation';

export function getBaseUrl() {
  if (!import.meta.env.PROD) return '';
  return import.meta.env.VITE_API_URL;
}

export const LONG_RUNNING_ROUTES = [
  '/api/docs/v1/ordres-du-jour/{ordreDuJourId}.pdf',
  '/api/docs/v1/proces-verbaux/{procesVerbalId}.pdf',
  '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}/url',
  '/api/docs/v1/sessions/{sessionId}/ordres-du-jour/{ordreDuJourId}',
  '/api/docs/v1/sessions/{sessionId}/proces-verbaux/{procesVerbalId}',
  '/api/observations/v1/export.xlsx',
  '/api/sessions/v2/{sessionId}/propositions.xlsx',
  '/api/sessions/v2/{sessionId}/propositions/missing-evaluations.xlsx',
] as const;

export function routeToPattern(route: string): RegExp {
  const source = route
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\\\{[^}]+\\\}/g, '[^/?#]+')
    .replace(/\{[^}]+\}/g, '[^/?#]+');

  return new RegExp(`${source}(\\?|#|$)`);
}

/** an upload lasts as long as the line is slow, whatever the server does: a video takes minutes */
export const UPLOAD_ROUTES = [
  '/api/help/v1/pages/{page}/screenshots',
  '/api/rapports/v2/{rapportId}/files',
  '/api/rapports/v2/{rapportId}/screenshots',
  '/api/sessions/v2/{sessionId}/multiattachments',
  '/api/sessions/v2/{sessionId}/propositions/{propositionId}/attachments',
  '/api/sessions/v2/{sessionId}/propositions/{propositionId}/observations',
  '/api/sessions/v2/{sessionId}/propositions/{propositionId}/observations/{observationId}',
  '/api/sessions/v2/{sessionId}/propositions/{propositionId}/observations/{observationId}/membre-comments/screenshots',
  '/api/sessions/v2/{sessionId}/propositions/{propositionId}/synthese/attachments',
  '/api/sessions/v2/{sessionId}/propositions/{propositionId}/synthese/screenshots',
] as const;

/** the timeout also aborts the reading of the body: a large file takes minutes on a slow line */
export const DOWNLOAD_ROUTES = [
  '/api/appels-a-candidatures/v1/{appelId}/candidatures/{candidatureId}/attachment',
  '/api/files/v1/{fileUrlId}',
] as const;

const LONG_RUNNING_PATTERNS = LONG_RUNNING_ROUTES.map(routeToPattern);
const UPLOAD_PATTERNS = UPLOAD_ROUTES.map(routeToPattern);
const DOWNLOAD_PATTERNS = DOWNLOAD_ROUTES.map(routeToPattern);
// Node drops a request still arriving after 5 minutes (requestTimeout, left to its default by the API): to raise one, raise both
const UPLOAD_TIMEOUT_MS = 5 * 60_000;
// sized for the largest file served (100 MiB): a line of about 3 Mbit/s
const DOWNLOAD_TIMEOUT_MS = 5 * 60_000;

export function timeoutFor(init: string | URL | Request): number {
  const url = typeof init === 'string' ? init : init instanceof URL ? init.toString() : init.url;
  const isQuery =
    init instanceof URL || (typeof init !== 'string' && [undefined, 'GET'].includes(init.method));
  // the same route lists or removes attachments: only a writing carries a file
  const isWriting = init instanceof Request && ['PATCH', 'POST', 'PUT'].includes(init.method);
  if (isWriting && UPLOAD_PATTERNS.some((pattern) => pattern.test(url))) return UPLOAD_TIMEOUT_MS;
  if (isQuery && DOWNLOAD_PATTERNS.some((pattern) => pattern.test(url))) return DOWNLOAD_TIMEOUT_MS;

  const isLongRunningUrl = LONG_RUNNING_PATTERNS.some((pattern) => pattern.test(url));

  return isQuery && !isLongRunningUrl ? 10_000 : 60_000;
}

/** @see https://heyapi.dev/openapi-ts/clients/fetch#runtime-api */
export const createClientConfig: CreateClientConfig = (config) => ({
  ...config,
  baseUrl: getBaseUrl(),
  credentials: 'include',
  fetch: async (init) => {
    const request = new Request(init);
    const impersonationId = tabImpersonation.id;
    if (impersonationId) request.headers.set(IMPERSONATION_HEADER, impersonationId);

    const response = await globalThis
      .fetch(request, { signal: AbortSignal.timeout(timeoutFor(request)) })
      .catch((error: unknown) => {
        // fetch rejects a dropped connection as a TypeError, which nothing tells apart from a bug downstream
        throw error instanceof TypeError ? new DOMException(error.message, 'NetworkError') : error;
      });
    if (impersonationId && response.status === 401) tabImpersonation.end();
    appVersion.observe(response);
    return httpAssert(response);
  },
  throwOnError: true,
});
