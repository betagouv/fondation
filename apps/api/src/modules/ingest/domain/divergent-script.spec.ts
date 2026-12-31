import { describe, expect, it } from 'vitest';

import { isScriptDivergent } from './divergent-script';

describe('isScriptDivergent', () => {
  const expected = '1b505a8caa08';

  it('reports a relay announcing another digest', () => {
    expect(isScriptDivergent({ announced: 'deadbeef1234', expected, fromRelay: true })).toBe(true);
  });

  it('reports a relay announcing nothing, which is an older copy', () => {
    expect(isScriptDivergent({ announced: undefined, expected, fromRelay: true })).toBe(true);
  });

  it('accepts a relay announcing the expected digest', () => {
    expect(isScriptDivergent({ announced: expected, expected, fromRelay: true })).toBe(false);
  });

  it('never blames the relay for a manual upload, which carries no digest', () => {
    expect(isScriptDivergent({ announced: undefined, expected, fromRelay: false })).toBe(false);
  });

  it('stays quiet while no digest is expected, before the first deployment', () => {
    expect(isScriptDivergent({ announced: undefined, expected: null, fromRelay: true })).toBe(false);
  });
});
