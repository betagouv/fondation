import { describe, expect, it } from 'vitest';

import { unrecognisedTransparenceMessage } from './unrecognised-transparence';

const recognised = {
  unknownCurrentPosteId: null,
  unknownMagistratId: null,
  unknownSessionId: null,
  unknownTargetPosteId: null,
};

describe('unrecognisedTransparenceMessage', () => {
  it('only warns about a current poste gone from LOLFI', () => {
    expect(unrecognisedTransparenceMessage({ ...recognised, unknownCurrentPosteId: 1234 })).toEqual({
      severity: 'WARNING',
      text: 'poste actuel "1234" inconnu',
    });
  });

  it('reports the unknown magistrat first when the current poste is unknown too', () => {
    expect(
      unrecognisedTransparenceMessage({
        ...recognised,
        unknownCurrentPosteId: 1234,
        unknownMagistratId: 'M42',
      }),
    ).toEqual({ severity: 'ERROR', text: 'magistrat "M42" inconnu' });
  });

  it('reports an unknown target poste as an error', () => {
    expect(unrecognisedTransparenceMessage({ ...recognised, unknownTargetPosteId: 5678 })).toEqual({
      severity: 'ERROR',
      text: 'poste visé "5678" inconnu',
    });
  });
});
