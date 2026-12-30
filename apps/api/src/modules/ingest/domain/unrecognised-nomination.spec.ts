import { describe, expect, it } from 'vitest';

import { unrecognisedNominationMessage } from './unrecognised-nomination';

const recognised = {
  unknownCurrentPosteId: null,
  unknownMagistratId: null,
  unknownSessionId: null,
  unknownTargetPosteId: null,
};

describe('unrecognisedNominationMessage', () => {
  it('only warns about a current poste gone from LOLFI', () => {
    expect(unrecognisedNominationMessage({ ...recognised, unknownCurrentPosteId: 1234 })).toEqual({
      severity: 'WARNING',
      text: 'poste actuel "1234" inconnu',
    });
  });

  it('reports the unknown magistrat first when the current poste is unknown too', () => {
    expect(
      unrecognisedNominationMessage({
        ...recognised,
        unknownCurrentPosteId: 1234,
        unknownMagistratId: 'M42',
      }),
    ).toEqual({ severity: 'ERROR', text: 'magistrat "M42" inconnu' });
  });

  it('reports an unknown target poste as an error', () => {
    expect(unrecognisedNominationMessage({ ...recognised, unknownTargetPosteId: 5678 })).toEqual({
      severity: 'ERROR',
      text: 'poste visé "5678" inconnu',
    });
  });
});
