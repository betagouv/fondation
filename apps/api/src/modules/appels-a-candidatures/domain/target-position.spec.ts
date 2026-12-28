import { DateOnly } from '../../../utils/date-only';

import {
  preciseTargetPositionLabelOf,
  profiledPostsFoundByPrecision,
  suggestionOrderOf,
  type TargetPosition,
  targetPostOptions,
  withKnownProfiledPosts,
} from './target-position';

describe('targetPostOptions', () => {
  it('offers each chamber president then a profiled post after the one not profiled of a position', () => {
    expect(targetPostOptions().map(({ label, repeatable }) => [label, repeatable])).toEqual([
      ['Premier président', false],
      ['Président de la première chambre civile', false],
      ['Président de la deuxième chambre civile', false],
      ['Président de la troisième chambre civile', false],
      ['Président de la chambre commerciale, financière et économique', false],
      ['Président de la chambre sociale', false],
      ['Président de la chambre criminelle', false],
      ['Conseiller', false],
      ['Conseiller (profilé)', true],
      ['Conseiller référendaire', false],
      ['Conseiller référendaire (profilé)', true],
      ['Auditeur 2e grade', false],
      ['Auditeur 2e grade (profilé)', true],
      ['Auditeur 1er grade', false],
      ['Auditeur 1er grade (profilé)', true],
    ]);
  });

  it('names each post in lower case within a sentence', () => {
    expect(
      targetPostOptions()
        .filter(({ label }) => ['Conseiller référendaire', 'Président de la chambre sociale'].includes(label))
        .map(({ titleInSentence }) => titleInSentence),
    ).toEqual(['président de la chambre sociale', 'conseiller référendaire']);
  });
});

describe('preciseTargetPositionLabelOf', () => {
  it('names a profiled post with its precision and a chamber president by its chamber', () => {
    const lines: Pick<TargetPosition, 'chamber' | 'position' | 'precision' | 'profiled'>[] = [
      { chamber: null, position: 'COUNSELLOR', precision: 'chargé de mission', profiled: true },
      { chamber: 'SOCIAL', position: 'CHAMBER_PRESIDENT', precision: null, profiled: false },
    ];

    expect(lines.map(preciseTargetPositionLabelOf)).toEqual([
      'Conseiller (profilé) - chargé de mission',
      'Président de la chambre sociale',
    ]);
  });
});

describe('withKnownProfiledPosts', () => {
  const line = (props: Partial<TargetPosition>): TargetPosition => ({
    adaptsGuidelines: false,
    chamber: null,
    id: 'line',
    position: 'COUNSELLOR',
    precision: 'chef du SRI',
    profiled: true,
    profiledPostId: null,
    ...props,
  });
  const sri = { id: 'sri', position: 'COUNSELLOR' as const, precision: 'Chef du SRI' };

  it('names the known post of its position a precision names whatever its case', () => {
    expect(withKnownProfiledPosts([line({})], [sri])).toEqual([line({ profiledPostId: 'sri' })]);
  });

  it('names the known post a precision names whatever its spaces', () => {
    expect(withKnownProfiledPosts([line({ precision: 'chef  du\tSRI' })], [sri])).toEqual([
      line({ precision: 'chef  du\tSRI', profiledPostId: 'sri' }),
    ]);
  });

  it('names the oldest of two known posts with the same precision', () => {
    expect(withKnownProfiledPosts([line({})], [sri, { ...sri, id: 'newer' }])).toEqual([
      line({ profiledPostId: 'sri' }),
    ]);
  });

  it('never names a post another line of the appel names', () => {
    const picked = line({ id: 'picked', precision: 'chef du service', profiledPostId: 'sri' });

    expect(withKnownProfiledPosts([picked, line({})], [sri])).toEqual([picked, line({})]);
  });

  it.each([
    ['a line that names a post', line({ profiledPostId: 'sder' })],
    ['a line not profiled', line({ precision: null, profiled: false })],
    ['a line without precision', line({ precision: null })],
    ['a line of another position', line({ position: 'AUDITOR_FIRST_GRADE' })],
  ])('leaves %s as it is', (_, kept) => {
    expect(withKnownProfiledPosts([kept], [sri])).toEqual([kept]);
  });
});

describe('profiledPostsFoundByPrecision', () => {
  it('brings back the posts that lines sent without one found by their precision only', () => {
    const sent = [{ profiledPostId: null }, { profiledPostId: 'sder' }, { profiledPostId: null }];
    const named = [{ profiledPostId: 'sri' }, { profiledPostId: 'sder' }, { profiledPostId: null }];

    expect(profiledPostsFoundByPrecision(sent, named)).toEqual(['sri']);
  });
});

describe('suggestionOrderOf', () => {
  it('suggests first the post of the appel published last and then those without one in their order', () => {
    const posts = [
      { id: 'undated', lastAppelPublishedOn: null },
      { id: 'older', lastAppelPublishedOn: new DateOnly(2025, 3, 1) },
      { id: 'also undated', lastAppelPublishedOn: null },
      { id: 'latest', lastAppelPublishedOn: new DateOnly(2026, 11, 1) },
    ];

    expect(suggestionOrderOf(posts).map(({ id }) => id)).toEqual([
      'latest',
      'older',
      'undated',
      'also undated',
    ]);
  });
});
