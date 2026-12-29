import {
  nonAffectableMembres,
  nonDeportableMembres,
  refusedReporters,
  reporterWarnings,
} from './membre-deport';

const file = {
  assignedIds: new Set<string>(),
  deporteIds: new Set<string>(),
  magistratExcludedIds: new Set<string>(),
};

describe('nonAffectableMembres', () => {
  it('keeps every membre déporté on the file out of its reporters', () => {
    expect(nonAffectableMembres({ ...file, deporteIds: new Set(['membre-1', 'membre-2']) })).toEqual([
      { id: 'membre-1', reason: 'DEPORTE' },
      { id: 'membre-2', reason: 'DEPORTE' },
    ]);
  });

  it('keeps every membre who excluded the proposed magistrat out of its reporters', () => {
    expect(nonAffectableMembres({ ...file, magistratExcludedIds: new Set(['membre-1']) })).toEqual([
      { id: 'membre-1', reason: 'EXCLUDED_MAGISTRAT' },
    ]);
  });

  it('gives the déport of a membre who also excluded the magistrat', () => {
    expect(
      nonAffectableMembres({
        ...file,
        deporteIds: new Set(['membre-1']),
        magistratExcludedIds: new Set(['membre-1']),
      }),
    ).toEqual([{ id: 'membre-1', reason: 'DEPORTE' }]);
  });

  it('leaves a reporter in place who excluded the magistrat afterwards affectable', () => {
    expect(
      nonAffectableMembres({
        ...file,
        assignedIds: new Set(['membre-1']),
        magistratExcludedIds: new Set(['membre-1']),
      }),
    ).toEqual([]);
  });
});

describe('reporterWarnings', () => {
  it('warns about a reporter in place who excluded the magistrat afterwards', () => {
    expect(
      reporterWarnings({
        assignedIds: new Set(['membre-1', 'membre-2']),
        magistratExcludedIds: new Set(['membre-1', 'membre-3']),
      }),
    ).toEqual([{ id: 'membre-1', reason: 'EXCLUDED_MAGISTRAT' }]);
  });
});

describe('refusedReporters', () => {
  it('refuses a membre who excluded the proposed magistrat', () => {
    expect(
      refusedReporters({ ...file, magistratExcludedIds: new Set(['membre-1']), reporterIds: ['membre-1'] }),
    ).toEqual([{ id: 'membre-1', reason: 'EXCLUDED_MAGISTRAT' }]);
  });

  it('keeps a reporter in place who excluded the magistrat afterwards', () => {
    expect(
      refusedReporters({
        ...file,
        assignedIds: new Set(['membre-1']),
        magistratExcludedIds: new Set(['membre-1']),
        reporterIds: ['membre-1'],
      }),
    ).toEqual([]);
  });

  it('refuses a membre déporté even in place', () => {
    expect(
      refusedReporters({
        ...file,
        assignedIds: new Set(['membre-1']),
        deporteIds: new Set(['membre-1']),
        reporterIds: ['membre-1'],
      }),
    ).toEqual([{ id: 'membre-1', reason: 'DEPORTE' }]);
  });

  it('ignores a non affectable membre the affectation does not name', () => {
    expect(
      refusedReporters({ ...file, magistratExcludedIds: new Set(['membre-1']), reporterIds: ['membre-2'] }),
    ).toEqual([]);
  });
});

describe('nonDeportableMembres', () => {
  it('keeps a published reporter removed from the latest version, whose report still exists', () => {
    expect(nonDeportableMembres({ latestIds: new Set(), publishedIds: new Set(['membre-1']) })).toEqual([
      { id: 'membre-1', reason: 'REPORTER' },
    ]);
  });

  it('keeps a reporter of the latest version only, who becomes one once it is published', () => {
    expect(nonDeportableMembres({ latestIds: new Set(['membre-1']), publishedIds: new Set() })).toEqual([
      { id: 'membre-1', reason: 'REPORTER' },
    ]);
  });

  it('lists a reporter of both versions once', () => {
    expect(
      nonDeportableMembres({ latestIds: new Set(['membre-1']), publishedIds: new Set(['membre-1']) }),
    ).toEqual([{ id: 'membre-1', reason: 'REPORTER' }]);
  });

  it('lets every membre take a déport on a file without reporter', () => {
    expect(nonDeportableMembres({ latestIds: new Set(), publishedIds: new Set() })).toEqual([]);
  });
});
