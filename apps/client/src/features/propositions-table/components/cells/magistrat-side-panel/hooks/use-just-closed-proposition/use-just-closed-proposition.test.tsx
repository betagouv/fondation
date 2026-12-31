import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useJustClosedProposition } from './use-just-closed-proposition.hook';

describe('useJustClosedProposition', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const render = () =>
    renderHook(({ activeId }) => useJustClosedProposition(activeId), {
      initialProps: { activeId: 'proposition-1' as string | null },
    });

  it('should give the proposition just closed for a second', () => {
    const { rerender, result } = render();

    rerender({ activeId: null });
    expect(result.current).toBe('proposition-1');

    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBeNull();
  });

  it('should give nothing while a proposition is open', () => {
    const { rerender, result } = render();

    rerender({ activeId: null });
    rerender({ activeId: 'proposition-2' });

    expect(result.current).toBeNull();
  });
});
