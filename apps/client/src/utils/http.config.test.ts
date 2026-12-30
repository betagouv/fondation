import { afterEach, describe, expect, it, vi } from 'vitest';

import sdk from '../generated/api/sdk.ts?raw';

import {
  createClientConfig,
  DOWNLOAD_ROUTES,
  LONG_RUNNING_ROUTES,
  routeToPattern,
  timeoutFor,
  UPLOAD_ROUTES,
} from './http.config';

describe('createClientConfig', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ['a dropped connection as a network error', new TypeError('Failed to fetch'), 'NetworkError'],
    ['a timeout as is', new DOMException('signal timed out', 'TimeoutError'), 'TimeoutError'],
  ])('rejects %s', async (_, failure, name) => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(failure));
    const { fetch } = createClientConfig();

    await expect(fetch!('https://api.dev/api/sessions/v2')).rejects.toMatchObject({ name });
  });
});

describe('timeoutFor', () => {
  it('gives a reading ten seconds, a writing a minute and an upload five minutes', () => {
    expect(timeoutFor(new Request('https://api.dev/api/sessions/v2/s1/propositions'))).toBe(10_000);
    expect(timeoutFor(new Request('https://api.dev/api/sessions/v2/s1/propositions.xlsx'))).toBe(60_000);
    expect(
      timeoutFor(new Request('https://api.dev/api/help/v1/pages/MEMBRE/content', { method: 'PUT' })),
    ).toBe(60_000);
    expect(
      timeoutFor(new Request('https://api.dev/api/help/v1/pages/MEMBRE/screenshots', { method: 'POST' })),
    ).toBe(300_000);
  });

  it('gives five minutes to the download of an attachment of a candidature, up to 100 MiB', () => {
    expect(
      timeoutFor(new Request('https://api.dev/api/appels-a-candidatures/v1/c1/candidatures/a1/attachment')),
    ).toBe(300_000);
  });

  it('gives five minutes to the download of a stored file, up to 50 MiB', () => {
    expect(timeoutFor(new Request('https://api.dev/api/files/v1/f1?download='))).toBe(300_000);
  });

  it('gives five minutes to the upload of an attachment, not to its listing nor its removal', () => {
    const attachments = 'https://api.dev/api/sessions/v2/s1/propositions/f1/synthese/attachments';
    expect(timeoutFor(new Request(attachments, { method: 'POST' }))).toBe(300_000);
    expect(
      timeoutFor(
        new Request('https://api.dev/api/sessions/v2/s1/propositions/f1/observations/o1', {
          method: 'PATCH',
        }),
      ),
    ).toBe(300_000);
    expect(timeoutFor(new Request('https://api.dev/api/sessions/v2/s1/propositions/f1/observations'))).toBe(
      10_000,
    );
    expect(timeoutFor(new Request(`${attachments}?fileIds=a`, { method: 'DELETE' }))).toBe(60_000);
  });

  it.each([
    'https://api.dev/api/rapports/v2/r1/screenshots',
    'https://api.dev/api/sessions/v2/s1/propositions/f1/synthese/screenshots',
    'https://api.dev/api/sessions/v2/s1/propositions/f1/observations/o1/membre-comments/screenshots',
  ])('gives five minutes to the upload of a screenshot pasted in a text: %s', (url) => {
    expect(timeoutFor(new Request(url, { method: 'POST' }))).toBe(300_000);
  });
});

describe('UPLOAD_ROUTES', () => {
  it.each(UPLOAD_ROUTES)('%s still exists in the generated sdk', (route) => {
    expect(sdk).toContain(`url: '${route}'`);
  });

  it.each([
    ['/api/help/v1/pages/MEMBRE/screenshots', true],
    ['https://api.dev/api/help/v1/pages/SECRETARIAT_GENERAL/screenshots', true],
    ['/api/help/v1/pages/MEMBRE/content', false],
  ])('matches %s: %s', (url, expected) => {
    const patterns = UPLOAD_ROUTES.map(routeToPattern);
    expect(patterns.some((pattern) => pattern.test(url))).toBe(expected);
  });
});

describe('DOWNLOAD_ROUTES', () => {
  it.each(DOWNLOAD_ROUTES)('%s still exists in the generated sdk', (route) => {
    expect(sdk).toContain(`url: '${route}'`);
  });

  it.each([
    ['/api/files/v1/f1', true],
    ['https://api.dev/api/files/v1/f1?download=', true],
    ['/api/files/v1/f1/metadata', false],
  ])('matches %s: %s', (url, expected) => {
    const patterns = DOWNLOAD_ROUTES.map(routeToPattern);
    expect(patterns.some((pattern) => pattern.test(url))).toBe(expected);
  });
});

describe('LONG_RUNNING_ROUTES', () => {
  it.each(LONG_RUNNING_ROUTES)('%s still exists in the generated sdk', (route) => {
    expect(sdk).toContain(`url: '${route}'`);
  });

  it.each([
    ['/api/docs/v1/ordres-du-jour/abc.pdf', true],
    ['https://api.dev/api/docs/v1/sessions/s1/proces-verbaux/o1', true],
    ['/api/docs/v1/notices-de-restitution/p1/url', true],
    ['/api/docs/v1/sessions/s1/ordres-du-jour/a1/blocks', false],
    ['/api/docs/v1/sessions/s1/new-proces-verbaux/ordres-du-jour', false],
    ['/api/docs/v1/ordres-du-jour/a1', false],
    ['/api/docs/v1/notices-de-restitution/p1/html', false],
    ['/api/sessions/v2/s1/propositions.xlsx', true],
    ['/api/sessions/v2/s1/propositions/missing-evaluations.xlsx', true],
    ['/api/sessions/v2/s1/propositions', false],
  ])('matches %s: %s', (url, expected) => {
    const patterns = LONG_RUNNING_ROUTES.map(routeToPattern);
    expect(patterns.some((pattern) => pattern.test(url))).toBe(expected);
  });
});
