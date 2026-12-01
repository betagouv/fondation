import { describe, expect, it } from 'vitest';

import { unrecognisedNominationMessage } from './unrecognised-nomination';

const recognised = {
  unknownCurrentPositionId: null,
  unknownMagistratId: null,
  unknownSessionId: null,
  unknownTargetPositionId: null,
};

describe('unrecognisedNominationMessage', () => {
  it('only warns about a current position gone from LOLFI', () => {
    expect(unrecognisedNominationMessage({ ...recognised, unknownCurrentPositionId: 1234 })).toEqual({
      severity: 'WARNING',
      text: 'poste actuel "1234" inconnu',
    });
  });

  it('reports the unknown magistrat first when the current position is unknown too', () => {
    expect(
      unrecognisedNominationMessage({
        ...recognised,
        unknownCurrentPositionId: 1234,
        unknownMagistratId: 'M42',
      }),
    ).toEqual({ severity: 'ERROR', text: 'magistrat "M42" inconnu' });
  });

  it('reports an unknown target position as an error', () => {
    expect(unrecognisedNominationMessage({ ...recognised, unknownTargetPositionId: 5678 })).toEqual({
      severity: 'ERROR',
      text: 'poste visé "5678" inconnu',
    });
  });
});
