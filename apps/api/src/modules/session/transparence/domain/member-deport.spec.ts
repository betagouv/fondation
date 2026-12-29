import {
  nonAffectableMembers,
  nonDeportableMembers,
  refusedReporters,
  reporterWarnings,
} from './member-deport';

const file = {
  assignedIds: new Set<string>(),
  deporteIds: new Set<string>(),
  magistratExcludedIds: new Set<string>(),
};

describe('nonAffectableMembers', () => {
  it('keeps every membre déporté on the file out of its reporters', () => {
    expect(nonAffectableMembers({ ...file, deporteIds: new Set(['member-1', 'member-2']) })).toEqual([
      { id: 'member-1', reason: 'DEPORTE' },
      { id: 'member-2', reason: 'DEPORTE' },
    ]);
  });

  it('keeps every member who excluded the proposed magistrat out of its reporters', () => {
    expect(nonAffectableMembers({ ...file, magistratExcludedIds: new Set(['member-1']) })).toEqual([
      { id: 'member-1', reason: 'EXCLUDED_MAGISTRAT' },
    ]);
  });

  it('gives the déport of a member who also excluded the magistrat', () => {
    expect(
      nonAffectableMembers({
        ...file,
        deporteIds: new Set(['member-1']),
        magistratExcludedIds: new Set(['member-1']),
      }),
    ).toEqual([{ id: 'member-1', reason: 'DEPORTE' }]);
  });

  it('leaves a reporter in place who excluded the magistrat afterwards affectable', () => {
    expect(
      nonAffectableMembers({
        ...file,
        assignedIds: new Set(['member-1']),
        magistratExcludedIds: new Set(['member-1']),
      }),
    ).toEqual([]);
  });
});

describe('reporterWarnings', () => {
  it('warns about a reporter in place who excluded the magistrat afterwards', () => {
    expect(
      reporterWarnings({
        assignedIds: new Set(['member-1', 'member-2']),
        magistratExcludedIds: new Set(['member-1', 'member-3']),
      }),
    ).toEqual([{ id: 'member-1', reason: 'EXCLUDED_MAGISTRAT' }]);
  });
});

describe('refusedReporters', () => {
  it('refuses a member who excluded the proposed magistrat', () => {
    expect(
      refusedReporters({ ...file, magistratExcludedIds: new Set(['member-1']), reporterIds: ['member-1'] }),
    ).toEqual([{ id: 'member-1', reason: 'EXCLUDED_MAGISTRAT' }]);
  });

  it('keeps a reporter in place who excluded the magistrat afterwards', () => {
    expect(
      refusedReporters({
        ...file,
        assignedIds: new Set(['member-1']),
        magistratExcludedIds: new Set(['member-1']),
        reporterIds: ['member-1'],
      }),
    ).toEqual([]);
  });

  it('refuses a membre déporté even in place', () => {
    expect(
      refusedReporters({
        ...file,
        assignedIds: new Set(['member-1']),
        deporteIds: new Set(['member-1']),
        reporterIds: ['member-1'],
      }),
    ).toEqual([{ id: 'member-1', reason: 'DEPORTE' }]);
  });

  it('ignores a non affectable member the affectation does not name', () => {
    expect(
      refusedReporters({ ...file, magistratExcludedIds: new Set(['member-1']), reporterIds: ['member-2'] }),
    ).toEqual([]);
  });
});

describe('nonDeportableMembers', () => {
  it('keeps a published reporter removed from the latest version, whose report still exists', () => {
    expect(nonDeportableMembers({ latestIds: new Set(), publishedIds: new Set(['member-1']) })).toEqual([
      { id: 'member-1', reason: 'REPORTER' },
    ]);
  });

  it('keeps a reporter of the latest version only, who becomes one once it is published', () => {
    expect(nonDeportableMembers({ latestIds: new Set(['member-1']), publishedIds: new Set() })).toEqual([
      { id: 'member-1', reason: 'REPORTER' },
    ]);
  });

  it('lists a reporter of both versions once', () => {
    expect(
      nonDeportableMembers({ latestIds: new Set(['member-1']), publishedIds: new Set(['member-1']) }),
    ).toEqual([{ id: 'member-1', reason: 'REPORTER' }]);
  });

  it('lets every member take a déport on a file without reporter', () => {
    expect(nonDeportableMembers({ latestIds: new Set(), publishedIds: new Set() })).toEqual([]);
  });
});
