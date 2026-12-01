import { describe, expect, it } from 'vitest';

import { unrecognisedCandidatureMessage } from './unrecognised-candidature';

describe('unrecognisedCandidatureMessage', () => {
  it('only warns about a magistrat unknown to the candidature', () => {
    expect(unrecognisedCandidatureMessage({ unknownMagistratId: 42 })).toEqual({
      severity: 'WARNING',
      text: 'magistrat "42" inconnu',
    });
  });
});
