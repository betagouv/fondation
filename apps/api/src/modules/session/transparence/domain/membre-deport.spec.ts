import {
  nonAffectableMembres,
  nonDeportableMembres,
  rapporteurWarnings,
  refusedRapporteurs,
} from './membre-deport';

const proposition = {
  assignedIds: new Set<string>(),
  deporteIds: new Set<string>(),
  magistratExcludedIds: new Set<string>(),
};

describe('nonAffectableMembres', () => {
  it('keeps every membre déporté on the proposition out of its rapporteurs', () => {
    expect(nonAffectableMembres({ ...proposition, deporteIds: new Set(['membre-1', 'membre-2']) })).toEqual([
      { id: 'membre-1', reason: 'DEPORTE' },
      { id: 'membre-2', reason: 'DEPORTE' },
    ]);
  });

  it('keeps every membre who excluded the proposed magistrat out of its rapporteurs', () => {
    expect(nonAffectableMembres({ ...proposition, magistratExcludedIds: new Set(['membre-1']) })).toEqual([
      { id: 'membre-1', reason: 'EXCLUDED_MAGISTRAT' },
    ]);
  });

  it('gives the déport of a membre who also excluded the magistrat', () => {
    expect(
      nonAffectableMembres({
        ...proposition,
        deporteIds: new Set(['membre-1']),
        magistratExcludedIds: new Set(['membre-1']),
      }),
    ).toEqual([{ id: 'membre-1', reason: 'DEPORTE' }]);
  });

  it('leaves a rapporteur in place who excluded the magistrat afterwards affectable', () => {
    expect(
      nonAffectableMembres({
        ...proposition,
        assignedIds: new Set(['membre-1']),
        magistratExcludedIds: new Set(['membre-1']),
      }),
    ).toEqual([]);
  });
});

describe('rapporteurWarnings', () => {
  it('warns about a rapporteur in place who excluded the magistrat afterwards', () => {
    expect(
      rapporteurWarnings({
        assignedIds: new Set(['membre-1', 'membre-2']),
        magistratExcludedIds: new Set(['membre-1', 'membre-3']),
      }),
    ).toEqual([{ id: 'membre-1', reason: 'EXCLUDED_MAGISTRAT' }]);
  });
});

describe('refusedRapporteurs', () => {
  it('refuses a membre who excluded the proposed magistrat', () => {
    expect(
      refusedRapporteurs({
        ...proposition,
        magistratExcludedIds: new Set(['membre-1']),
        rapporteurIds: ['membre-1'],
      }),
    ).toEqual([{ id: 'membre-1', reason: 'EXCLUDED_MAGISTRAT' }]);
  });

  it('keeps a rapporteur in place who excluded the magistrat afterwards', () => {
    expect(
      refusedRapporteurs({
        ...proposition,
        assignedIds: new Set(['membre-1']),
        magistratExcludedIds: new Set(['membre-1']),
        rapporteurIds: ['membre-1'],
      }),
    ).toEqual([]);
  });

  it('refuses a membre déporté even in place', () => {
    expect(
      refusedRapporteurs({
        ...proposition,
        assignedIds: new Set(['membre-1']),
        deporteIds: new Set(['membre-1']),
        rapporteurIds: ['membre-1'],
      }),
    ).toEqual([{ id: 'membre-1', reason: 'DEPORTE' }]);
  });

  it('ignores a non affectable membre the affectation does not name', () => {
    expect(
      refusedRapporteurs({
        ...proposition,
        magistratExcludedIds: new Set(['membre-1']),
        rapporteurIds: ['membre-2'],
      }),
    ).toEqual([]);
  });
});

describe('nonDeportableMembres', () => {
  it('keeps a published rapporteur removed from the latest version, whose rapport still exists', () => {
    expect(nonDeportableMembres({ latestIds: new Set(), publishedIds: new Set(['membre-1']) })).toEqual([
      { id: 'membre-1', reason: 'RAPPORTEUR' },
    ]);
  });

  it('keeps a rapporteur of the latest version only, who becomes one once it is published', () => {
    expect(nonDeportableMembres({ latestIds: new Set(['membre-1']), publishedIds: new Set() })).toEqual([
      { id: 'membre-1', reason: 'RAPPORTEUR' },
    ]);
  });

  it('lists a rapporteur of both versions once', () => {
    expect(
      nonDeportableMembres({ latestIds: new Set(['membre-1']), publishedIds: new Set(['membre-1']) }),
    ).toEqual([{ id: 'membre-1', reason: 'RAPPORTEUR' }]);
  });

  it('lets every membre take a déport on a proposition without rapporteur', () => {
    expect(nonDeportableMembres({ latestIds: new Set(), publishedIds: new Set() })).toEqual([]);
  });
});
