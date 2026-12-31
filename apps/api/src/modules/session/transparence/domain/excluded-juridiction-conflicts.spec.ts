import { excludedJuridictionConflicts } from './excluded-juridiction-conflicts';

describe('excludedJuridictionConflicts', () => {
  const rennes = { id: 'CA  RENNES', label: 'Cour d’appel de Rennes' };
  const lyon = { id: 'CA  LYON', label: 'Cour d’appel de Lyon' };
  const honorine = { firstName: 'honorine', id: 'honorine', lastName: 'dupont' };
  const gaston = { firstName: 'gaston', id: 'gaston', lastName: 'martin' };

  it('reports each membre who excluded the current or the targeted juridiction', () => {
    const conflicts = excludedJuridictionConflicts(
      { current: rennes, targeted: lyon },
      new Map([
        [rennes.id, [honorine]],
        [lyon.id, [gaston]],
      ]),
    );

    expect(conflicts).toEqual([
      { juridiction: rennes, membre: honorine },
      { juridiction: lyon, membre: gaston },
    ]);
  });

  it('reports a juridiction once when it is both current and targeted', () => {
    const conflicts = excludedJuridictionConflicts(
      { current: rennes, targeted: rennes },
      new Map([[rennes.id, [honorine]]]),
    );

    expect(conflicts).toEqual([{ juridiction: rennes, membre: honorine }]);
  });

  it('reports nothing for a proposition without juridictions', () => {
    expect(
      excludedJuridictionConflicts({ current: null, targeted: null }, new Map([[rennes.id, [honorine]]])),
    ).toEqual([]);
  });
});
