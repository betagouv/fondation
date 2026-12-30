import { renderHook } from '@testing-library/react';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { getMySessionPropositionsPath, useMyPropositionsFilter } from './useMyPropositionsFilter';

describe('getMySessionPropositionsPath', () => {
  it('opens the session with only the propositions of the membre shown', () => {
    const path = getMySessionPropositionsPath({ sessionId: 'session', userId: 'membre' });
    const searchParams = path.slice(path.indexOf('?'));

    const { result } = renderHook(() => useMyPropositionsFilter('membre'), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <NuqsTestingAdapter searchParams={searchParams}>{children}</NuqsTestingAdapter>
      ),
    });

    expect(result.current[0]).toBe(true);
  });
});
