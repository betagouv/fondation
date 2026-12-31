import {
  auditionRequirementOf,
  expectedRapporteursCount,
  isAuditionExpected,
  isAuditionRequired,
} from './auditioned-poste.policy';

function proposition(props: {
  detectedJuridictionId?: string | null;
  detectedJuridictionType?: string | null;
  detectedTargetedFonctionId?: string | null;
  targetedPoste?: string | null;
}) {
  return {
    detectedJuridictionId: props.detectedJuridictionId ?? null,
    detectedJuridictionType: props.detectedJuridictionType ?? null,
    detectedTargetedFonctionId: props.detectedTargetedFonctionId ?? null,
    targetedPoste: props.targetedPoste ?? null,
  };
}

describe('isAuditionExpected', () => {
  it.each([
    '1PC',
    'IG-CIGJ',
    'IGJ',
    'IGSJ',
    'PG',
    'PR',
    'PR F',
    'PRA F',
    'PRACO',
    'PRACOADJ',
    'PRAT',
    'PRATA',
  ])('expects an audition for the targeted fonction %s whatever the juridiction', (fonctionId) => {
    expect(
      isAuditionExpected(
        proposition({
          detectedJuridictionId: 'CA  LYON',
          detectedJuridictionType: 'CA',
          detectedTargetedFonctionId: fonctionId,
        }),
      ),
    ).toBe(true);
  });

  it.each([
    ['1AG', 'CC  PARIS'],
    ['1VP', 'TJ  PARIS'],
    ['AG', 'CC  PARIS'],
    ['AG SE', 'CC  PARIS'],
    ['AGR', 'CC  PARIS'],
    ['PRA', 'TJ  PARIS'],
  ])('expects an audition for the fonction %s at %s', (fonctionId, juridictionId) => {
    expect(
      isAuditionExpected(
        proposition({ detectedJuridictionId: juridictionId, detectedTargetedFonctionId: fonctionId }),
      ),
    ).toBe(true);
  });

  it.each([
    ['1VP', 'TJ  LYON'],
    ['AG', 'CA  LYON'],
    ['PRA', 'TJ  LYON'],
  ])(
    'does not expect an audition for the fonction %s outside the targeted juridiction (%s)',
    (fonctionId, juridictionId) => {
      expect(
        isAuditionExpected(
          proposition({
            detectedJuridictionId: juridictionId,
            detectedJuridictionType: juridictionId.slice(0, 2),
            detectedTargetedFonctionId: fonctionId,
          }),
        ),
      ).toBe(false);
    },
  );

  it("expects an audition for the first advocate general of any cour d'appel", () => {
    expect(
      isAuditionExpected(
        proposition({
          detectedJuridictionId: 'CA  LYON',
          detectedJuridictionType: 'CA',
          detectedTargetedFonctionId: '1AG',
        }),
      ),
    ).toBe(true);
  });

  it('falls back on the poste label when the proposition predates LOLFI detection', () => {
    expect(
      isAuditionExpected(proposition({ targetedPoste: "Procureur Général près la cour d'appel de Lyon" })),
    ).toBe(true);
  });

  it('does not expect an audition for a regular poste', () => {
    expect(
      isAuditionExpected(proposition({ targetedPoste: 'Président de chambre CA AIX EN PROVENCE' })),
    ).toBe(false);
  });
});

describe('isAuditionRequired', () => {
  const auditionedPoste = proposition({ detectedTargetedFonctionId: 'PG' });
  const regularPoste = proposition({ targetedPoste: 'Président de chambre CA AIX EN PROVENCE' });

  it('follows the poste until the secretariat decides', () => {
    expect(isAuditionRequired({ ...auditionedPoste, auditionRequested: null })).toBe(true);
    expect(isAuditionRequired({ ...regularPoste, auditionRequested: null })).toBe(false);
  });

  it('lets the secretariat request an audition on a regular poste', () => {
    expect(isAuditionRequired({ ...regularPoste, auditionRequested: true })).toBe(true);
  });
});

describe('auditionRequirementOf', () => {
  const auditionedPoste = proposition({ detectedTargetedFonctionId: 'PG' });
  const regularPoste = proposition({ targetedPoste: 'Président de chambre CA AIX EN PROVENCE' });

  it('credits the poste whenever it requires the audition', () => {
    expect(auditionRequirementOf({ ...auditionedPoste, auditionRequested: true })).toBe('POSTE');
  });

  it('credits the secretariat with an audition added on a regular poste', () => {
    expect(auditionRequirementOf({ ...regularPoste, auditionRequested: true })).toBe('SECRETARIAT');
  });
});

describe('expectedRapporteursCount', () => {
  it('expects two rapporteurs on an auditioned poste', () => {
    expect(
      expectedRapporteursCount(
        proposition({ detectedJuridictionId: 'CA  LYON', detectedTargetedFonctionId: 'PG' }),
      ),
    ).toBe(2);
  });

  it('expects a single rapporteur on an avocat général référendaire at the Cour de cassation', () => {
    expect(
      expectedRapporteursCount(
        proposition({ detectedJuridictionId: 'CC  PARIS', detectedTargetedFonctionId: 'AGR' }),
      ),
    ).toBeNull();
  });

  it('expects two rapporteurs on the public prosecutor of Paris', () => {
    expect(
      expectedRapporteursCount(
        proposition({ detectedJuridictionId: 'TJ  PARIS', detectedTargetedFonctionId: 'PR' }),
      ),
    ).toBe(2);
  });

  it('expects a single rapporteur on a public prosecutor outside Paris', () => {
    expect(
      expectedRapporteursCount(
        proposition({ detectedJuridictionId: 'TJ  GRASSE', detectedTargetedFonctionId: 'PR' }),
      ),
    ).toBeNull();
  });

  it.each(['PR F', 'PRACO', 'PRAT'])(
    'expects two rapporteurs on the national prosecutor %s',
    (fonctionId) => {
      expect(
        expectedRapporteursCount(
          proposition({ detectedJuridictionId: 'TJ  PARIS', detectedTargetedFonctionId: fonctionId }),
        ),
      ).toBe(2);
    },
  );

  it('expects nothing in particular on a regular poste', () => {
    expect(
      expectedRapporteursCount(proposition({ targetedPoste: 'Président de chambre CA AIX EN PROVENCE' })),
    ).toBeNull();
  });
});
