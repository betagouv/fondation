import { DateOnly } from '../../../utils/date-only';

import {
  postesProfilesFoundByPrecision,
  preciseTargetPosteLabelOf,
  suggestionOrderOf,
  type TargetPoste,
  targetPosteOptions,
  withKnownPostesProfiles,
} from './target-poste';

describe('targetPosteOptions', () => {
  it('offers each président de chambre then a profiled poste after the one not profiled of a fonction', () => {
    expect(targetPosteOptions().map(({ label, repeatable }) => [label, repeatable])).toEqual([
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

  it('names each poste in lower case within a sentence', () => {
    expect(
      targetPosteOptions()
        .filter(({ label }) => ['Conseiller référendaire', 'Président de la chambre sociale'].includes(label))
        .map(({ titleInSentence }) => titleInSentence),
    ).toEqual(['président de la chambre sociale', 'conseiller référendaire']);
  });
});

describe('preciseTargetPosteLabelOf', () => {
  it('names a profiled poste with its precision and a président de chambre by its chambre', () => {
    const lines: Pick<TargetPoste, 'chambre' | 'fonction' | 'precision' | 'profiled'>[] = [
      { chambre: null, fonction: 'CONSEILLER', precision: 'chargé de mission', profiled: true },
      { chambre: 'SOCIALE', fonction: 'PRESIDENT_DE_CHAMBRE', precision: null, profiled: false },
    ];

    expect(lines.map(preciseTargetPosteLabelOf)).toEqual([
      'Conseiller (profilé) - chargé de mission',
      'Président de la chambre sociale',
    ]);
  });
});

describe('withKnownPostesProfiles', () => {
  const line = (props: Partial<TargetPoste>): TargetPoste => ({
    adaptsLignesDirectricesDeGestion: false,
    chambre: null,
    fonction: 'CONSEILLER',
    id: 'line',
    posteProfileId: null,
    precision: 'chef du SRI',
    profiled: true,
    ...props,
  });
  const sri = { fonction: 'CONSEILLER' as const, id: 'sri', precision: 'Chef du SRI' };

  it('names the known poste of its fonction a precision names whatever its case', () => {
    expect(withKnownPostesProfiles([line({})], [sri])).toEqual([line({ posteProfileId: 'sri' })]);
  });

  it('names the known poste a precision names whatever its spaces', () => {
    expect(withKnownPostesProfiles([line({ precision: 'chef  du\tSRI' })], [sri])).toEqual([
      line({ posteProfileId: 'sri', precision: 'chef  du\tSRI' }),
    ]);
  });

  it('names the oldest of two known postes with the same precision', () => {
    expect(withKnownPostesProfiles([line({})], [sri, { ...sri, id: 'newer' }])).toEqual([
      line({ posteProfileId: 'sri' }),
    ]);
  });

  it('never names a poste another line of the appel names', () => {
    const picked = line({ id: 'picked', posteProfileId: 'sri', precision: 'chef du service' });

    expect(withKnownPostesProfiles([picked, line({})], [sri])).toEqual([picked, line({})]);
  });

  it.each([
    ['a line that names a poste', line({ posteProfileId: 'sder' })],
    ['a line not profiled', line({ precision: null, profiled: false })],
    ['a line without precision', line({ precision: null })],
    ['a line of another fonction', line({ fonction: 'AUDITEUR_PREMIER_GRADE' })],
  ])('leaves %s as it is', (_, kept) => {
    expect(withKnownPostesProfiles([kept], [sri])).toEqual([kept]);
  });
});

describe('postesProfilesFoundByPrecision', () => {
  it('brings back the postes that lines sent without one found by their precision only', () => {
    const sent = [{ posteProfileId: null }, { posteProfileId: 'sder' }, { posteProfileId: null }];
    const named = [{ posteProfileId: 'sri' }, { posteProfileId: 'sder' }, { posteProfileId: null }];

    expect(postesProfilesFoundByPrecision(sent, named)).toEqual(['sri']);
  });
});

describe('suggestionOrderOf', () => {
  it('suggests first the poste of the appel published last and then those without one in their order', () => {
    const postes = [
      { id: 'undated', lastAppelPublishedOn: null },
      { id: 'older', lastAppelPublishedOn: new DateOnly(2025, 3, 1) },
      { id: 'also undated', lastAppelPublishedOn: null },
      { id: 'latest', lastAppelPublishedOn: new DateOnly(2026, 11, 1) },
    ];

    expect(suggestionOrderOf(postes).map(({ id }) => id)).toEqual([
      'latest',
      'older',
      'undated',
      'also undated',
    ]);
  });
});
