import { preciseTargetPositionLabelOf, type TargetPosition, targetPostOptions } from './target-position';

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
});

describe('preciseTargetPositionLabelOf', () => {
  it('names a profiled post with its precision and a chamber president by its chamber', () => {
    const lines: Pick<TargetPosition, 'chamber' | 'position' | 'precision' | 'profiled'>[] = [
      { chamber: null, position: 'COUNSELLOR', precision: 'chargé de mission', profiled: true },
      { chamber: 'SOCIAL', position: 'CHAMBER_PRESIDENT', precision: null, profiled: false },
    ];

    expect(lines.map(preciseTargetPositionLabelOf)).toEqual([
      'Conseiller (profilé) – chargé de mission',
      'Président de la chambre sociale',
    ]);
  });
});
