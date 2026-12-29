import {
  auditionRequirementOf,
  expectedRapporteursCount,
  isAuditionExpected,
  isAuditionRequired,
} from './auditioned-position.policy';

function file(props: {
  detectedJuridictionId?: string | null;
  detectedJuridictionType?: string | null;
  detectedTargetedFunctionId?: string | null;
  targetedPosition?: string | null;
}) {
  return {
    detectedJuridictionId: props.detectedJuridictionId ?? null,
    detectedJuridictionType: props.detectedJuridictionType ?? null,
    detectedTargetedFunctionId: props.detectedTargetedFunctionId ?? null,
    targetedPosition: props.targetedPosition ?? null,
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
  ])('expects an audition for the targeted function %s whatever the juridiction', (functionId) => {
    expect(
      isAuditionExpected(
        file({
          detectedJuridictionId: 'CA  LYON',
          detectedJuridictionType: 'CA',
          detectedTargetedFunctionId: functionId,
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
  ])('expects an audition for the function %s at %s', (functionId, juridictionId) => {
    expect(
      isAuditionExpected(
        file({ detectedJuridictionId: juridictionId, detectedTargetedFunctionId: functionId }),
      ),
    ).toBe(true);
  });

  it.each([
    ['1VP', 'TJ  LYON'],
    ['AG', 'CA  LYON'],
    ['PRA', 'TJ  LYON'],
  ])(
    'does not expect an audition for the function %s outside the targeted juridiction (%s)',
    (functionId, juridictionId) => {
      expect(
        isAuditionExpected(
          file({
            detectedJuridictionId: juridictionId,
            detectedJuridictionType: juridictionId.slice(0, 2),
            detectedTargetedFunctionId: functionId,
          }),
        ),
      ).toBe(false);
    },
  );

  it("expects an audition for the first advocate general of any cour d'appel", () => {
    expect(
      isAuditionExpected(
        file({
          detectedJuridictionId: 'CA  LYON',
          detectedJuridictionType: 'CA',
          detectedTargetedFunctionId: '1AG',
        }),
      ),
    ).toBe(true);
  });

  it('falls back on the position label when the file predates LOLFI detection', () => {
    expect(
      isAuditionExpected(file({ targetedPosition: "Procureur Général près la cour d'appel de Lyon" })),
    ).toBe(true);
  });

  it('does not expect an audition for a regular position', () => {
    expect(isAuditionExpected(file({ targetedPosition: 'Président de chambre CA AIX EN PROVENCE' }))).toBe(
      false,
    );
  });
});

describe('isAuditionRequired', () => {
  const auditionedPosition = file({ detectedTargetedFunctionId: 'PG' });
  const regularPosition = file({ targetedPosition: 'Président de chambre CA AIX EN PROVENCE' });

  it('follows the position until the secretariat decides', () => {
    expect(isAuditionRequired({ ...auditionedPosition, auditionRequested: null })).toBe(true);
    expect(isAuditionRequired({ ...regularPosition, auditionRequested: null })).toBe(false);
  });

  it('lets the secretariat request an audition on a regular position', () => {
    expect(isAuditionRequired({ ...regularPosition, auditionRequested: true })).toBe(true);
  });
});

describe('auditionRequirementOf', () => {
  const auditionedPosition = file({ detectedTargetedFunctionId: 'PG' });
  const regularPosition = file({ targetedPosition: 'Président de chambre CA AIX EN PROVENCE' });

  it('credits the position whenever it requires the audition', () => {
    expect(auditionRequirementOf({ ...auditionedPosition, auditionRequested: true })).toBe('POSITION');
  });

  it('credits the secretariat with an audition added on a regular position', () => {
    expect(auditionRequirementOf({ ...regularPosition, auditionRequested: true })).toBe('SECRETARIAT');
  });
});

describe('expectedRapporteursCount', () => {
  it('expects two rapporteurs on an auditioned position', () => {
    expect(
      expectedRapporteursCount(file({ detectedJuridictionId: 'CA  LYON', detectedTargetedFunctionId: 'PG' })),
    ).toBe(2);
  });

  it('expects a single rapporteur on a referendary advocate general at the Cour de cassation', () => {
    expect(
      expectedRapporteursCount(
        file({ detectedJuridictionId: 'CC  PARIS', detectedTargetedFunctionId: 'AGR' }),
      ),
    ).toBeNull();
  });

  it('expects two rapporteurs on the public prosecutor of Paris', () => {
    expect(
      expectedRapporteursCount(
        file({ detectedJuridictionId: 'TJ  PARIS', detectedTargetedFunctionId: 'PR' }),
      ),
    ).toBe(2);
  });

  it('expects a single rapporteur on a public prosecutor outside Paris', () => {
    expect(
      expectedRapporteursCount(
        file({ detectedJuridictionId: 'TJ  GRASSE', detectedTargetedFunctionId: 'PR' }),
      ),
    ).toBeNull();
  });

  it.each(['PR F', 'PRACO', 'PRAT'])(
    'expects two rapporteurs on the national prosecutor %s',
    (functionId) => {
      expect(
        expectedRapporteursCount(
          file({ detectedJuridictionId: 'TJ  PARIS', detectedTargetedFunctionId: functionId }),
        ),
      ).toBe(2);
    },
  );

  it('expects nothing in particular on a regular position', () => {
    expect(
      expectedRapporteursCount(file({ targetedPosition: 'Président de chambre CA AIX EN PROVENCE' })),
    ).toBeNull();
  });
});
