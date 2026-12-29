import { DateOnly } from '../../../../../utils/date-only';
import { FormationEnum } from '../../../../shared/formation.enum';

import { AffectableMembre, AutoAffectationMembre } from './auto-affectation-membre';
import { AutoAffectationNominationFile } from './auto-affectation-nomination-file';

describe('auto affectation membre', () => {
  const session: { date: DateOnly; formation: FormationEnum } = {
    date: DateOnly.fromJson({ day: 1, month: 1, year: 2026 }),
    formation: 'SIEGE',
  };

  it('should sort membres', () => {
    // oxfmt-ignore
    const membres = [
      AutoAffectationMembre.from({ session, id: 'membre-1', excludedJuridictions: new Set(), affectationCountPerGrade: new Map([['G1', 1]]) }),
      AutoAffectationMembre.from({ session, id: 'membre-2', excludedJuridictions: new Set(), affectationCountPerGrade: new Map([['G3', 1]]) }),
      AutoAffectationMembre.from({ session, id: 'membre-3', excludedJuridictions: new Set(), affectationCountPerGrade: new Map() }),
    ];

    const sortedMembreIds = membres
      .toSorted(AutoAffectationMembre.fromLeastToMostWorkload)
      .map(({ id }) => id);

    expect(sortedMembreIds).toEqual(['membre-3', 'membre-1', 'membre-2']);
  });

  it('should prepare an affectable membre', () => {
    const membre = AutoAffectationMembre.from({
      session,
      id: 'membre-1',
      excludedJuridictions: new Set(),
      affectationCountPerGrade: new Map([['G1', 1]]),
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
          AutoAffectationNominationFile.from({
            session,
            number: 1,
            id: 'file-1',
            targetedGrade: 'G2',
            targetedJuridiction: 'CA  NANTES',
            currentJuridiction: 'CA  LYON',
          }),
        ),
      ).toBe(false);
    });

    it('should not allow an affectation to a membre déporté on the file', () => {
      const membre = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set());

      expect(
        membre.canReportOn(
          AutoAffectationNominationFile.from({
            session,
            number: 1,
            id: 'file-1',
            membreDeporteIds: new Set(['membre-1']),
            targetedGrade: 'G2',
            targetedJuridiction: 'CA  STRASBOURG',
            currentJuridiction: 'CA  LYON',
          }),
        ),
      ).toBe(false);
    });

    it('should not allow an affectation to a membre who excluded the proposed magistrat', () => {
      const membre = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set());

      expect(
        membre.canReportOn(
          AutoAffectationNominationFile.from({
            currentJuridiction: 'CA  LYON',
            id: 'file-1',
            magistratExcludedMembreIds: new Set(['membre-1']),
            number: 1,
            session,
            targetedGrade: 'G2',
            targetedJuridiction: 'CA  STRASBOURG',
          }),
        ),
      ).toBe(false);
    });

    it('should check affectation on a list of files', () => {
      const membre = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set(['CA  NANTES']));

      const files = ['CA  STRASBOURG', 'CA  NANTES'].map(
        // oxfmt-ignore
        (targetedJuridiction, i) => AutoAffectationNominationFile.from({ number: i + 1, id: `file-${i + 1}`, targetedGrade: 'G2', currentJuridiction: 'CA  LYON', targetedJuridiction, session }),
      );

      expect(membre.canReportOn(files)).toBe(false);
    });

    it('should not allow an affectation from another formation', () => {
      const membre = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set(['CA  NANTES']));

      expect(
        membre.canReportOn(
          AutoAffectationNominationFile.from({
            number: 1,
            id: 'file-1',
            targetedGrade: 'G2',
            targetedJuridiction: 'CA  STRASBOURG',
            currentJuridiction: 'CA  LYON',
            session: {
              formation: 'PARQUET',
              date: session.date,
            },
          }),
        ),
      ).toBe(false);
    });

    it('should allow an affectation', () => {
      const membre = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set(['CA  NANTES']));

      expect(
        membre.canReportOn(
          AutoAffectationNominationFile.from({
            session,
            number: 1,
            id: 'file-1',
            targetedGrade: 'G2',
            targetedJuridiction: 'CA  STRASBOURG',
            currentJuridiction: 'CA  LYON',
          }),
        ),
      ).toBe(true);
    });

    it('should exchange files with another membre', () => {
      const membre1 = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set(['CA  NANTES']));

      const membre2 = new AffectableMembre(3, 'membre-2', 'SIEGE', new Set());

      membre2.affect([
        AutoAffectationNominationFile.from({
          number: 1,
          id: 'file-1',
          targetedGrade: 'G2',
          targetedJuridiction: 'CA  STRASBOURG',
          currentJuridiction: 'CA  LYON',
          session: {
            formation: 'SIEGE',
            date: session.date,
          },
        }),
        AutoAffectationNominationFile.from({
          number: 2,
          id: 'file-2',
          targetedGrade: 'G2',
          targetedJuridiction: 'CA  STRASBOURG',
          currentJuridiction: 'CA  LYON',
          session: {
            formation: 'SIEGE',
            date: session.date,
          },
        }),
      ]);

      const exchanged = membre2.exchangeLastAffectationWith(membre1, [
        AutoAffectationNominationFile.from({
          number: 3,
          id: 'file-3',
          targetedGrade: 'G2',
          targetedJuridiction: 'CA  STRASBOURG',
          currentJuridiction: 'CA  NANTES',
          session: {
            formation: 'SIEGE',
            date: session.date,
          },
        }),
      ]);

      expect(exchanged).toBe(true);
      expect(membre1.affectations).toEqual([
        expect.objectContaining({ nominationFileId: 'file-1' }),
        expect.objectContaining({ nominationFileId: 'file-2' }),
      ]);
      expect(membre2.affectations).toEqual([expect.objectContaining({ nominationFileId: 'file-3' })]);
    });

    it('should NOT exchange files with another not compatible membre', () => {
      const membre1 = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set(['CA  NANTES']));

      const membre2 = new AffectableMembre(3, 'membre-2', 'SIEGE', new Set(['CA  STRASBOURG']));

      membre2.affect([
        AutoAffectationNominationFile.from({
          number: 1,
          id: 'file-1',
          targetedGrade: 'G2',
          targetedJuridiction: 'CA  RENNES',
          currentJuridiction: 'CA  LYON',
          session: {
            formation: 'SIEGE',
            date: session.date,
          },
        }),
        AutoAffectationNominationFile.from({
          number: 2,
          id: 'file-2',
          targetedGrade: 'G2',
          targetedJuridiction: 'CA  RENNES',
          currentJuridiction: 'CA  LYON',
          session: {
            formation: 'SIEGE',
            date: session.date,
          },
        }),
      ]);

      const exchanged = membre2.exchangeLastAffectationWith(membre1, [
        AutoAffectationNominationFile.from({
          number: 3,
          id: 'file-3',
          targetedGrade: 'G2',
          targetedJuridiction: 'CA  STRASBOURG',
          currentJuridiction: 'CA  NANTES',
          session: {
            formation: 'SIEGE',
            date: session.date,
          },
        }),
      ]);

      expect(exchanged).toBe(false);
    });

    it('should NOT exchange files with a membre without affectations', () => {
      const membre1 = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set(['CA  NANTES']));

      const membre2 = new AffectableMembre(3, 'membre-2', 'SIEGE', new Set(['CA  STRASBOURG']));

      const exchanged = membre2.exchangeLastAffectationWith(membre1, [
        AutoAffectationNominationFile.from({
          number: 3,
          id: 'file-3',
          targetedGrade: 'G2',
          targetedJuridiction: 'CA  STRASBOURG',
          currentJuridiction: 'CA  NANTES',
          session: {
            formation: 'SIEGE',
            date: session.date,
          },
        }),
      ]);

      expect(exchanged).toBe(false);
    });

    it('should NOT exchange files with a membre without affectations when files are not compatible', () => {
      const membre1 = new AffectableMembre(3, 'membre-1', 'SIEGE', new Set(['CA  NANTES', 'CA  LYON']));

      const membre2 = new AffectableMembre(3, 'membre-2', 'SIEGE', new Set());

      membre2.affect([
        AutoAffectationNominationFile.from({
          number: 1,
          id: 'file-1',
          targetedGrade: 'G2',
          targetedJuridiction: 'CA  RENNES',
          currentJuridiction: 'CA  LYON',
          session: {
            formation: 'SIEGE',
            date: session.date,
          },
        }),
      ]);

      const exchanged = membre2.exchangeLastAffectationWith(membre1, [
        AutoAffectationNominationFile.from({
          number: 3,
          id: 'file-3',
          targetedGrade: 'G2',
          targetedJuridiction: 'CA  STRASBOURG',
          currentJuridiction: 'CA  NANTES',
          session: {
            formation: 'SIEGE',
            date: session.date,
          },
        }),
      ]);

      expect(exchanged).toBe(false);
    });
  });
});
