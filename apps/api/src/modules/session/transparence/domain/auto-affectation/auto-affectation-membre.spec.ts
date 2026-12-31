import { DateOnly } from '../../../../../utils/date-only';
import { FormationEnum } from '../../../../shared/formation.enum';

import { AffectableMembre, AutoAffectationMembre } from './auto-affectation-membre';
import { AutoAffectationProposition } from './auto-affectation-proposition';

describe('auto affectation membre', () => {
  const session: { date: DateOnly; formation: FormationEnum } = {
    date: DateOnly.fromJson({ day: 1, month: 1, year: 2026 }),
    formation: 'SIEGE',
  };

  it('should sort membres', () => {
    // oxfmt-ignore
    const membres = [
      AutoAffectationMembre.from({ affectationCountPerGrade: new Map([['G1', 1]]), excludedJuridictions: new Set(), id: 'membre-1', session }),
      AutoAffectationMembre.from({ affectationCountPerGrade: new Map([['G3', 1]]), excludedJuridictions: new Set(), id: 'membre-2', session }),
      AutoAffectationMembre.from({ affectationCountPerGrade: new Map(), excludedJuridictions: new Set(), id: 'membre-3', session }),
    ];

    const sortedMembreIds = membres
      .toSorted(AutoAffectationMembre.fromLeastToMostWorkload)
      .map(({ id }) => id);

    expect(sortedMembreIds).toEqual(['membre-3', 'membre-1', 'membre-2']);
  });

  it('should prepare an affectable membre', () => {
    const membre = AutoAffectationMembre.from({
      affectationCountPerGrade: new Map([['G1', 1]]),
      excludedJuridictions: new Set(),
      id: 'membre-1',
      session,
    });

    const affectableMembreBuilder = membre.prepare(4);
    affectableMembreBuilder.increaseTake();

    const affectableMembre = affectableMembreBuilder.build();
    expect(affectableMembre).toBeInstanceOf(AffectableMembre);
    expect(affectableMembre.take).toBe(5);
  });

  describe('affectable membre', () => {
    it('should not allow an affectation from an excluded juridiction', () => {
      const membre = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set(['CA  NANTES']));

      expect(
        membre.canReportOn(
          AutoAffectationProposition.from({
            currentJuridiction: 'CA  LYON',
            id: 'proposition-1',
            number: 1,
            session,
            targetedGrade: 'G2',
            targetedJuridiction: 'CA  NANTES',
          }),
        ),
      ).toBe(false);
    });

    it('should not allow an affectation to a membre déporté on the proposition', () => {
      const membre = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set());

      expect(
        membre.canReportOn(
          AutoAffectationProposition.from({
            currentJuridiction: 'CA  LYON',
            id: 'proposition-1',
            membreDeporteIds: new Set(['membre-1']),
            number: 1,
            session,
            targetedGrade: 'G2',
            targetedJuridiction: 'CA  STRASBOURG',
          }),
        ),
      ).toBe(false);
    });

    it('should not allow an affectation to a membre who excluded the proposed magistrat', () => {
      const membre = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set());

      expect(
        membre.canReportOn(
          AutoAffectationProposition.from({
            currentJuridiction: 'CA  LYON',
            id: 'proposition-1',
            magistratExcludedMembreIds: new Set(['membre-1']),
            number: 1,
            session,
            targetedGrade: 'G2',
            targetedJuridiction: 'CA  STRASBOURG',
          }),
        ),
      ).toBe(false);
    });

    it('should check affectation on a list of propositions', () => {
      const membre = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set(['CA  NANTES']));

      const propositions = ['CA  STRASBOURG', 'CA  NANTES'].map(
        // oxfmt-ignore
        (targetedJuridiction, i) => AutoAffectationProposition.from({ currentJuridiction: 'CA  LYON', id: `proposition-${i + 1}`, number: i + 1, session, targetedGrade: 'G2', targetedJuridiction }),
      );

      expect(membre.canReportOn(propositions)).toBe(false);
    });

    it('should not allow an affectation from another formation', () => {
      const membre = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set(['CA  NANTES']));

      expect(
        membre.canReportOn(
          AutoAffectationProposition.from({
            currentJuridiction: 'CA  LYON',
            id: 'proposition-1',
            number: 1,
            session: {
              date: session.date,
              formation: 'PARQUET',
            },
            targetedGrade: 'G2',
            targetedJuridiction: 'CA  STRASBOURG',
          }),
        ),
      ).toBe(false);
    });

    it('should allow an affectation', () => {
      const membre = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set(['CA  NANTES']));

      expect(
        membre.canReportOn(
          AutoAffectationProposition.from({
            currentJuridiction: 'CA  LYON',
            id: 'proposition-1',
            number: 1,
            session,
            targetedGrade: 'G2',
            targetedJuridiction: 'CA  STRASBOURG',
          }),
        ),
      ).toBe(true);
    });

    it('should exchange propositions with another membre', () => {
      const membre1 = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set(['CA  NANTES']));

      const membre2 = new AffectableMembre(3, 'membre-2', 'SIEGE', new Set());

      membre2.affect([
        AutoAffectationProposition.from({
          currentJuridiction: 'CA  LYON',
          id: 'proposition-1',
          number: 1,
          session: {
            date: session.date,
            formation: 'SIEGE',
          },
          targetedGrade: 'G2',
          targetedJuridiction: 'CA  STRASBOURG',
        }),
        AutoAffectationProposition.from({
          currentJuridiction: 'CA  LYON',
          id: 'proposition-2',
          number: 2,
          session: {
            date: session.date,
            formation: 'SIEGE',
          },
          targetedGrade: 'G2',
          targetedJuridiction: 'CA  STRASBOURG',
        }),
      ]);

      const exchanged = membre2.exchangeLastAffectationWith(membre1, [
        AutoAffectationProposition.from({
          currentJuridiction: 'CA  NANTES',
          id: 'proposition-3',
          number: 3,
          session: {
            date: session.date,
            formation: 'SIEGE',
          },
          targetedGrade: 'G2',
          targetedJuridiction: 'CA  STRASBOURG',
        }),
      ]);

      expect(exchanged).toBe(true);
      expect(membre1.affectations).toEqual([
        expect.objectContaining({ propositionId: 'proposition-1' }),
        expect.objectContaining({ propositionId: 'proposition-2' }),
      ]);
      expect(membre2.affectations).toEqual([expect.objectContaining({ propositionId: 'proposition-3' })]);
    });

    it('should NOT exchange propositions with another not compatible membre', () => {
      const membre1 = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set(['CA  NANTES']));

      const membre2 = new AffectableMembre(3, 'membre-2', 'SIEGE', new Set(['CA  STRASBOURG']));

      membre2.affect([
        AutoAffectationProposition.from({
          currentJuridiction: 'CA  LYON',
          id: 'proposition-1',
          number: 1,
          session: {
            date: session.date,
            formation: 'SIEGE',
          },
          targetedGrade: 'G2',
          targetedJuridiction: 'CA  RENNES',
        }),
        AutoAffectationProposition.from({
          currentJuridiction: 'CA  LYON',
          id: 'proposition-2',
          number: 2,
          session: {
            date: session.date,
            formation: 'SIEGE',
          },
          targetedGrade: 'G2',
          targetedJuridiction: 'CA  RENNES',
        }),
      ]);

      const exchanged = membre2.exchangeLastAffectationWith(membre1, [
        AutoAffectationProposition.from({
          currentJuridiction: 'CA  NANTES',
          id: 'proposition-3',
          number: 3,
          session: {
            date: session.date,
            formation: 'SIEGE',
          },
          targetedGrade: 'G2',
          targetedJuridiction: 'CA  STRASBOURG',
        }),
      ]);

      expect(exchanged).toBe(false);
    });

    it('should NOT exchange propositions with a membre without affectations', () => {
      const membre1 = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set(['CA  NANTES']));

      const membre2 = new AffectableMembre(3, 'membre-2', 'SIEGE', new Set(['CA  STRASBOURG']));

      const exchanged = membre2.exchangeLastAffectationWith(membre1, [
        AutoAffectationProposition.from({
          currentJuridiction: 'CA  NANTES',
          id: 'proposition-3',
          number: 3,
          session: {
            date: session.date,
            formation: 'SIEGE',
          },
          targetedGrade: 'G2',
          targetedJuridiction: 'CA  STRASBOURG',
        }),
      ]);

      expect(exchanged).toBe(false);
    });

    it('should NOT exchange propositions with a membre without affectations when propositions are not compatible', () => {
      const membre1 = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set(['CA  NANTES', 'CA  LYON']));

      const membre2 = new AffectableMembre(3, 'membre-2', 'SIEGE', new Set());

      membre2.affect([
        AutoAffectationProposition.from({
          currentJuridiction: 'CA  LYON',
          id: 'proposition-1',
          number: 1,
          session: {
            date: session.date,
            formation: 'SIEGE',
          },
          targetedGrade: 'G2',
          targetedJuridiction: 'CA  RENNES',
        }),
      ]);

      const exchanged = membre2.exchangeLastAffectationWith(membre1, [
        AutoAffectationProposition.from({
          currentJuridiction: 'CA  NANTES',
          id: 'proposition-3',
          number: 3,
          session: {
            date: session.date,
            formation: 'SIEGE',
          },
          targetedGrade: 'G2',
          targetedJuridiction: 'CA  STRASBOURG',
        }),
      ]);

      expect(exchanged).toBe(false);
    });
  });
});
