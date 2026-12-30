import { DateOnly } from '../../../../../utils/date-only';
import { FormationEnum } from '../../../../shared/formation.enum';

import { AutoAffectationMembre } from './auto-affectation-membre';
import { AutoAffectationProposition } from './auto-affectation-proposition';
import { AutoAffectations } from './auto-affectations';

describe('automated affectation', () => {
  const session: { formation: FormationEnum; date: DateOnly } = {
    formation: 'PARQUET',
    date: new DateOnly(2025, 12, 10),
  };

  it('should use the rapport contributions count to auto affect membres to propositions', () => {
    const membres = [
      AutoAffectationMembre.from({
        session,
        excludedJuridictions: new Set(['CA  RENNES']),
        affectationCountPerGrade: new Map([['G1', 10]]),
        id: 'membreId',
      }),
      AutoAffectationMembre.from({
        session,
        excludedJuridictions: new Set(['CA  STRASBOURG']),
        affectationCountPerGrade: new Map([['G1', 5]]),
        id: 'membreId2',
      }),
      AutoAffectationMembre.from({
        session,
        excludedJuridictions: new Set(['CA  LYON']),
        affectationCountPerGrade: new Map(),
        id: 'membreId3',
      }),
    ];

    const proposition = AutoAffectationProposition.from({
      session,
      id: 'nominationSessionPropositionId',
      targetedJuridiction: 'TGI  NANTES',
      targetedGrade: 'G2',
      currentJuridiction: 'TGI NANTES',
      number: 1,
    });

    const result = AutoAffectations.from({
      membres: [...membres],
      propositions: [proposition],
    }).distribute();

    const affectation = result.find(({ propositionId }) => propositionId === proposition.id);

    expect(affectation).toEqual({
      propositionId: 'nominationSessionPropositionId',
      rapporteurIds: ['membreId3'],
    });
  });

  it('should distribute propositions by grade between membres', () => {
    const membres = [
      AutoAffectationMembre.from({
        session,
        id: 'membreId1',
        excludedJuridictions: null,
        affectationCountPerGrade: new Map(),
      }),
      AutoAffectationMembre.from({
        session,
        id: 'membreId2',
        excludedJuridictions: null,
        affectationCountPerGrade: new Map(),
      }),
    ];

    // oxfmt-ignore
    const propositions: AutoAffectationProposition[] = [
      AutoAffectationProposition.from({ id: 'proposition-1', targetedGrade: 'G3sup', targetedJuridiction: 'CA  RENNES', currentJuridiction: 'CA  RENNES', number: 1, session }),
      AutoAffectationProposition.from({ id: 'proposition-2', targetedGrade: 'G3sup', targetedJuridiction: 'CA  RENNES', currentJuridiction: 'CA  RENNES', number: 2, session }),
      AutoAffectationProposition.from({ id: 'proposition-3', targetedGrade: 'G3', targetedJuridiction: 'CA  RENNES', currentJuridiction: 'CA  RENNES', number: 3, session }),
      AutoAffectationProposition.from({ id: 'proposition-4', targetedGrade: 'G3', targetedJuridiction: 'CA  RENNES', currentJuridiction: 'CA  RENNES', number: 4, session }),

      AutoAffectationProposition.from({ id: 'proposition-5', targetedGrade: 'G2', targetedJuridiction: 'CA  RENNES', currentJuridiction: 'CA  RENNES', number: 5, session }),
      AutoAffectationProposition.from({ id: 'proposition-6', targetedGrade: 'G2', targetedJuridiction: 'CA  RENNES', currentJuridiction: 'CA  RENNES', number: 6, session }),
      AutoAffectationProposition.from({ id: 'proposition-7', targetedGrade: 'G2', targetedJuridiction: 'CA  RENNES', currentJuridiction: 'CA  RENNES', number: 7, session }),
    ];

    const autoAffectations = AutoAffectations.from({ membres, propositions });
    const result = autoAffectations.distribute();

    // oxfmt-ignore
    {
      expect(result).toContainEqual({ propositionId: 'proposition-1', rapporteurIds: ['membreId1'] });
      expect(result).toContainEqual({ propositionId: 'proposition-2', rapporteurIds: ['membreId1'] });

      expect(result).toContainEqual({ propositionId: 'proposition-3', rapporteurIds: ['membreId2'] });
      expect(result).toContainEqual({ propositionId: 'proposition-4', rapporteurIds: ['membreId2'] });

      expect(result).toContainEqual({ propositionId: 'proposition-5', rapporteurIds: ['membreId1'] });
      expect(result).toContainEqual({ propositionId: 'proposition-6', rapporteurIds: ['membreId1'] });
      expect(result).toContainEqual({ propositionId: 'proposition-7', rapporteurIds: ['membreId2'] });
    }
  });

  it('should affect the same number of propositions to membres, despite their workload', () => {
    const membres = [
      AutoAffectationMembre.from({
        session,
        id: 'membreId1',
        excludedJuridictions: null,
        affectationCountPerGrade: new Map(),
      }),
      AutoAffectationMembre.from({
        session,
        id: 'membreId2',
        excludedJuridictions: null,
        affectationCountPerGrade: new Map([['G3sup', 3]]),
      }),
    ];

    // oxfmt-ignore
    const propositions: AutoAffectationProposition[] = [
      AutoAffectationProposition.from({ id: 'proposition-1', targetedGrade: 'G3', targetedJuridiction: 'CA  RENNES', currentJuridiction: 'CA  RENNES', number: 1, session }),
      AutoAffectationProposition.from({ id: 'proposition-2', targetedGrade: 'G3', targetedJuridiction: 'CA  RENNES', currentJuridiction: 'CA  RENNES', number: 2, session }),
      AutoAffectationProposition.from({ id: 'proposition-3', targetedGrade: 'G3', targetedJuridiction: 'CA  RENNES', currentJuridiction: 'CA  RENNES', number: 3, session }),

      AutoAffectationProposition.from({ id: 'proposition-4', targetedGrade: 'G2', targetedJuridiction: 'CA  RENNES', currentJuridiction: 'CA  RENNES', number: 4, session }),
      AutoAffectationProposition.from({ id: 'proposition-5', targetedGrade: 'G2', targetedJuridiction: 'CA  RENNES', currentJuridiction: 'CA  RENNES', number: 5, session }),

      AutoAffectationProposition.from({ id: 'proposition-7', targetedGrade: 'G1', targetedJuridiction: 'CA  RENNES', currentJuridiction: 'CA  RENNES', number: 7, session }),
      AutoAffectationProposition.from({ id: 'proposition-8', targetedGrade: 'G1', targetedJuridiction: 'CA  RENNES', currentJuridiction: 'CA  RENNES', number: 8, session }),
    ];

    const autoAffectations = AutoAffectations.from({ membres, propositions });
    const result = autoAffectations.distribute();

    // oxfmt-ignore
    {
      expect(result).toContainEqual({ propositionId: 'proposition-1', rapporteurIds: ['membreId1'] });
      expect(result).toContainEqual({ propositionId: 'proposition-2', rapporteurIds: ['membreId1'] });
      expect(result).toContainEqual({ propositionId: 'proposition-3', rapporteurIds: ['membreId2'] });

      expect(result).toContainEqual({ propositionId: 'proposition-4', rapporteurIds: ['membreId1'] });
      expect(result).toContainEqual({ propositionId: 'proposition-5', rapporteurIds: ['membreId2'] });

      expect(result).toContainEqual({ propositionId: 'proposition-7', rapporteurIds: ['membreId1'] });
      expect(result).toContainEqual({ propositionId: 'proposition-8', rapporteurIds: ['membreId2'] });
    }
  });

  it('should not affect anyone if no juridiction is compatible', () => {
    const membres = [
      AutoAffectationMembre.from({
        session,
        id: 'membreId1',
        excludedJuridictions: new Set(['CA  NANTES']),
        affectationCountPerGrade: new Map(),
      }),
      AutoAffectationMembre.from({
        session,
        id: 'membreId2',
        excludedJuridictions: new Set(['CA  NANTES']),
        affectationCountPerGrade: new Map(),
      }),
    ];

    // oxfmt-ignore
    const propositions: AutoAffectationProposition[] = [
      AutoAffectationProposition.from({ id: 'proposition-1', targetedGrade: 'G3', targetedJuridiction: 'CA  NANTES', currentJuridiction: 'CA  RENNES', number: 1, session }),
    ];

    const autoAffectations = AutoAffectations.from({ membres, propositions });
    const result = autoAffectations.distribute();

    expect(result).toEqual([]);
  });

  it('should ignore non affectable propositions', () => {
    const membres = [
      AutoAffectationMembre.from({
        session,
        id: 'membreId1',
        excludedJuridictions: new Set(['CA  NANTES']),
        affectationCountPerGrade: new Map(),
      }),
      AutoAffectationMembre.from({
        session,
        id: 'membreId2',
        excludedJuridictions: new Set(['CA  NANTES']),
        affectationCountPerGrade: new Map(),
      }),
    ];

    // oxfmt-ignore
    const propositions: AutoAffectationProposition[] = [
      AutoAffectationProposition.from({ id: 'proposition-1', targetedGrade: 'G3', targetedJuridiction: 'CA  LYON', currentJuridiction: 'CA  RENNES', number: 1, session }),
      AutoAffectationProposition.from({ id: 'proposition-2', targetedGrade: 'G3', targetedJuridiction: 'CA  NANTES', currentJuridiction: 'CA  RENNES', number: 2, session }),
      AutoAffectationProposition.from({ id: 'proposition-3', targetedGrade: 'G3', targetedJuridiction: 'CA  STRASBOURG', currentJuridiction: 'CA  RENNES', number: 3, session }),
      AutoAffectationProposition.from({ id: 'proposition-4', targetedGrade: 'G3', targetedJuridiction: 'CA  LYON', currentJuridiction: 'CA  RENNES', number: 4, session }),
    ];

    const autoAffectations = AutoAffectations.from({ membres, propositions });
    const result = autoAffectations.distribute();

    expect(result).toEqual([
      { propositionId: 'proposition-1', rapporteurIds: ['membreId1'] },
      { propositionId: 'proposition-3', rapporteurIds: ['membreId1'] },
      { propositionId: 'proposition-4', rapporteurIds: ['membreId2'] },
    ]);
  });

  it('should exchanges propositions between membres in case of juridiction exclusion', () => {
    const membres = [
      AutoAffectationMembre.from({
        session,
        id: 'membreId1',
        excludedJuridictions: new Set([]),
        affectationCountPerGrade: new Map(),
      }),
      AutoAffectationMembre.from({
        session,
        id: 'membreId2',
        excludedJuridictions: new Set(['CA  STRASBOURG']),
        affectationCountPerGrade: new Map(),
      }),
    ];

    // oxfmt-ignore
    const propositions: AutoAffectationProposition[] = [
      AutoAffectationProposition.from({ id: 'proposition-1', targetedGrade: 'G3', targetedJuridiction: 'CA  LYON', currentJuridiction: 'CA  RENNES', number: 1, session }),
      AutoAffectationProposition.from({ id: 'proposition-2', targetedGrade: 'G3', targetedJuridiction: 'CA  NANTES', currentJuridiction: 'CA  RENNES', number: 2, session }),
      AutoAffectationProposition.from({ id: 'proposition-3', targetedGrade: 'G3', targetedJuridiction: 'CA  STRASBOURG', currentJuridiction: 'CA  RENNES', number: 3, session }),
      AutoAffectationProposition.from({ id: 'proposition-4', targetedGrade: 'G3', targetedJuridiction: 'CA  LYON', currentJuridiction: 'CA  RENNES', number: 4, session }),
    ];

    const autoAffectations = AutoAffectations.from({ membres, propositions });
    const result = autoAffectations.distribute();

    expect(result).toEqual([
      { propositionId: 'proposition-3', rapporteurIds: ['membreId1'] },
      { propositionId: 'proposition-4', rapporteurIds: ['membreId1'] },
      { propositionId: 'proposition-1', rapporteurIds: ['membreId2'] },
      { propositionId: 'proposition-2', rapporteurIds: ['membreId2'] },
    ]);
  });

  it('should exchanges propositions between membres in case of juridiction exclusion for the first membre', () => {
    const membres = [
      AutoAffectationMembre.from({
        session,
        id: 'membreId1',
        excludedJuridictions: new Set(['CA  NANTES']),
        affectationCountPerGrade: new Map(),
      }),
      AutoAffectationMembre.from({
        session,
        id: 'membreId2',
        excludedJuridictions: new Set([]),
        affectationCountPerGrade: new Map(),
      }),
    ];

    // oxfmt-ignore
    const propositions: AutoAffectationProposition[] = [
      AutoAffectationProposition.from({ id: 'proposition-1', targetedGrade: 'G3', targetedJuridiction: 'CA  LYON', currentJuridiction: 'CA  RENNES', number: 1, session }),
      AutoAffectationProposition.from({ id: 'proposition-2', targetedGrade: 'G3', targetedJuridiction: 'CA  NANTES', currentJuridiction: 'CA  RENNES', number: 2, session }),
      AutoAffectationProposition.from({ id: 'proposition-3', targetedGrade: 'G3', targetedJuridiction: 'CA  STRASBOURG', currentJuridiction: 'CA  RENNES', number: 3, session }),
      AutoAffectationProposition.from({ id: 'proposition-4', targetedGrade: 'G3', targetedJuridiction: 'CA  LYON', currentJuridiction: 'CA  RENNES', number: 4, session }),
    ];

    const autoAffectations = AutoAffectations.from({ membres, propositions });
    const result = autoAffectations.distribute();

    expect(result).toEqual([
      { propositionId: 'proposition-3', rapporteurIds: ['membreId1'] },
      { propositionId: 'proposition-4', rapporteurIds: ['membreId1'] },
      { propositionId: 'proposition-1', rapporteurIds: ['membreId2'] },
      { propositionId: 'proposition-2', rapporteurIds: ['membreId2'] },
    ]);
  });

  it('should exchange propositions between membres when the first membre is déporté on a proposition', () => {
    const membres = [
      AutoAffectationMembre.from({
        session,
        id: 'membreId1',
        excludedJuridictions: new Set([]),
        affectationCountPerGrade: new Map(),
      }),
      AutoAffectationMembre.from({
        session,
        id: 'membreId2',
        excludedJuridictions: new Set([]),
        affectationCountPerGrade: new Map(),
      }),
    ];

    // oxfmt-ignore
    const propositions: AutoAffectationProposition[] = [
      AutoAffectationProposition.from({ id: 'proposition-1', targetedGrade: 'G3', targetedJuridiction: 'CA  LYON', currentJuridiction: 'CA  RENNES', number: 1, session }),
      AutoAffectationProposition.from({ id: 'proposition-2', membreDeporteIds: new Set(['membreId1']), targetedGrade: 'G3', targetedJuridiction: 'CA  LYON', currentJuridiction: 'CA  RENNES', number: 2, session }),
      AutoAffectationProposition.from({ id: 'proposition-3', targetedGrade: 'G3', targetedJuridiction: 'CA  LYON', currentJuridiction: 'CA  RENNES', number: 3, session }),
      AutoAffectationProposition.from({ id: 'proposition-4', targetedGrade: 'G3', targetedJuridiction: 'CA  LYON', currentJuridiction: 'CA  RENNES', number: 4, session }),
    ];

    const autoAffectations = AutoAffectations.from({ membres, propositions });
    const result = autoAffectations.distribute();

    expect(result).toEqual([
      { propositionId: 'proposition-3', rapporteurIds: ['membreId1'] },
      { propositionId: 'proposition-4', rapporteurIds: ['membreId1'] },
      { propositionId: 'proposition-1', rapporteurIds: ['membreId2'] },
      { propositionId: 'proposition-2', rapporteurIds: ['membreId2'] },
    ]);
  });

  it('should handle large affectations', () => {
    const membres = Array.from({ length: 18 }).map((_, i) =>
      AutoAffectationMembre.from({
        session,
        id: `membreId${i + 1}`,
        excludedJuridictions: new Set(),
        affectationCountPerGrade: new Map(),
      }),
    );

    const propositions = Array.from({ length: 65 }).map((_, i) =>
      // oxfmt-ignore
      AutoAffectationProposition.from({ id: `proposition-${i + 1}`, targetedGrade: 'G2', targetedJuridiction: 'CA  LYON', currentJuridiction: 'CA  LYON', number: i + 1, session }),
    );

    const autoAffectations = AutoAffectations.from({ membres, propositions });
    const result = autoAffectations.distribute();

    const perMembre = result.reduce(
      (membre, { rapporteurIds }) => ({
        ...membre,
        [rapporteurIds[0]!]: (membre[rapporteurIds[0]!] ?? 0) + 1,
      }),
      {} as Record<string, number>,
    );

    expect(perMembre['membreId1']).toBe(4);
    expect(perMembre['membreId2']).toBe(4);
    expect(perMembre['membreId3']).toBe(4);
    expect(perMembre['membreId4']).toBe(4);
    expect(perMembre['membreId5']).toBe(4);
    expect(perMembre['membreId6']).toBe(4);
    expect(perMembre['membreId7']).toBe(4);
    expect(perMembre['membreId8']).toBe(4);
    expect(perMembre['membreId9']).toBe(4);
    expect(perMembre['membreId10']).toBe(4);
    expect(perMembre['membreId11']).toBe(4);

    expect(perMembre['membreId12']).toBe(3);
    expect(perMembre['membreId13']).toBe(3);
    expect(perMembre['membreId14']).toBe(3);
    expect(perMembre['membreId15']).toBe(3);
    expect(perMembre['membreId16']).toBe(3);
    expect(perMembre['membreId17']).toBe(3);
    expect(perMembre['membreId18']).toBe(3);
  });
});
