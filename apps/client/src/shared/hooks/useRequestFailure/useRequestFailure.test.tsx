import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { defineMessages, IntlProvider, type MessageDescriptor } from 'react-intl';
import { describe, expect, it } from 'vitest';

import { failureWith } from '@/test-utils/http-failure';

import { type FailureReason, isPassingFailure, useRequestFailure } from './useRequestFailure';

const REASONS = defineMessages({
  refused: { defaultMessage: 'Une image pèse 5 Mo au plus.' },
});

function renderUseRequestFailure(reasons: Readonly<Partial<Record<FailureReason, MessageDescriptor>>>) {
  return renderHook(() => useRequestFailure(reasons), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <IntlProvider defaultLocale="fr" locale="fr">
        {children}
      </IntlProvider>
    ),
  }).result.current;
}

describe('useRequestFailure', () => {
  it('explains a refusal the caller knows, without suggesting to retry', () => {
    expect(renderUseRequestFailure(REASONS)(failureWith(400))).toBe('Une image pèse 5 Mo au plus.');
  });

  it('explains a file too large by itself, unless the caller does', () => {
    expect(renderUseRequestFailure({})(failureWith(413))).toBe('Le fichier dépasse 50 Mo.');
    expect(renderUseRequestFailure({ tooLarge: REASONS.refused })(failureWith(413))).toBe(
      'Une image pèse 5 Mo au plus.',
    );
  });

  it('suggests to retry a refusal the caller cannot explain', () => {
    expect(renderUseRequestFailure({})(failureWith(400))).toBe(
      'Réessayez et prévenez le support si cela persiste (code 400).',
    );
    expect(renderUseRequestFailure({})(failureWith(409))).toBe(
      'Réessayez et prévenez le support si cela persiste (code 409).',
    );
  });

  it('explains a conflict the caller knows, retrying being of no use', () => {
    expect(renderUseRequestFailure({ conflict: REASONS.refused })(failureWith(409))).toBe(
      'Une image pèse 5 Mo au plus.',
    );
  });

  it('explains a forbidden request the caller knows, without suggesting to retry', () => {
    expect(renderUseRequestFailure({})(failureWith(403))).toBe(
      'Réessayez et prévenez le support si cela persiste (code 403).',
    );
    expect(renderUseRequestFailure({ forbidden: REASONS.refused })(failureWith(403))).toBe(
      'Une image pèse 5 Mo au plus.',
    );
  });

  it('keeps a reason apart from a refusal', () => {
    expect(renderUseRequestFailure(REASONS)(failureWith(500))).toBe(
      'Réessayez et prévenez le support si cela persiste (code 500).',
    );
  });
});

describe('isPassingFailure', () => {
  it('tells a server out of reach or a dropped connection, which may answer a second try', () => {
    expect(isPassingFailure(failureWith(502))).toBe(true);
    expect(isPassingFailure(failureWith(503))).toBe(true);
    expect(isPassingFailure(new DOMException('Failed to fetch', 'NetworkError'))).toBe(true);
  });

  it('leaves out a refusal, a bug and a request that already waited its full delay, here or at the gateway', () => {
    expect(isPassingFailure(failureWith(400))).toBe(false);
    expect(isPassingFailure(failureWith(403))).toBe(false);
    expect(isPassingFailure(failureWith(500))).toBe(false);
    expect(isPassingFailure(failureWith(504))).toBe(false);
    expect(isPassingFailure(new DOMException('signal timed out', 'TimeoutError'))).toBe(false);
    expect(isPassingFailure(new TypeError('x is undefined'))).toBe(false);
  });
});
