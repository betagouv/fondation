import {
  type PlainProcesVerbalSnapshotProposition,
  ProcesVerbalSnapshotProposition,
} from './proces-verbal-snapshot-proposition';

const PROPOSITION_ID = 'proposition-id';
const FORGET = { id: 'membre-forget', name: 'M. Paul FORGET' };
const DUPONT = { id: 'membre-dupont', name: 'Mme Anne DUPONT' };
const DURAND = { id: 'membre-durand', name: 'Madame Camille DURAND' };
const DURAND_RENAMED = { ...DURAND, name: 'Madame Camille DURAND-MARTIN' };

function makeProposition(
  overrides: Partial<PlainProcesVerbalSnapshotProposition> = {},
): ProcesVerbalSnapshotProposition {
  return ProcesVerbalSnapshotProposition.from({
    hasManuallyEditedHtml: false,
    issue: { comment: null, value: 'SURSIS_A_STATUER' },
    membresDeportes: [],
    note: { html: null, outdatedBy: null, status: 'GENERATED' },
    propositionId: PROPOSITION_ID,
    rapporteurs: [DURAND],
    ...overrides,
  });
}

describe('ProcesVerbalSnapshotProposition', () => {
  it('keeps the suspension it reported when the proposition gets a final issue', () => {
    const proposition = makeProposition({ issue: { comment: null, value: 'SURSIS_A_STATUER' } });

    const diff = proposition.diff({
      issue: { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' },
      propositionId: PROPOSITION_ID,
    });

    expect(diff).toEqual([]);
  });

  it('still follows a suspended proposition that stays suspended', () => {
    const proposition = makeProposition({ issue: { comment: null, value: 'SURSIS_A_STATUER' } });

    const diff = proposition.diff({
      issue: { comment: 'en attente du complément', value: 'SURSIS_A_STATUER' },
      propositionId: PROPOSITION_ID,
    });

    expect(diff.map(({ action }) => action)).toEqual(['update']);
  });

  it('follows a proposition whose final issue changed', () => {
    const proposition = makeProposition({ issue: { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' } });

    const diff = proposition.diff({
      issue: { comment: 'motivation', value: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' },
      propositionId: PROPOSITION_ID,
    });

    expect(diff.map(({ action }) => action)).toEqual(['update']);
  });

  it('outdates a manually edited block rather than overwriting it', () => {
    const proposition = makeProposition({
      hasManuallyEditedHtml: true,
      issue: { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' },
    });

    const diff = proposition.diff({
      issue: { comment: 'motivation', value: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' },
      propositionId: PROPOSITION_ID,
    });

    expect(diff.map(({ action }) => action)).toEqual(['outdate']);
  });

  it('ignores an unchanged proposition', () => {
    const proposition = makeProposition({
      issue: { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' },
      membresDeportes: [FORGET],
    });

    const diff = proposition.diff({
      issue: { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' },
      membresDeportes: [FORGET],
      propositionId: PROPOSITION_ID,
      rapporteurs: [DURAND],
    });

    expect(diff).toEqual([]);
  });

  describe('rapporteurs', () => {
    it('lets a generated block follow a renamed rapporteur', () => {
      const proposition = makeProposition();

      const diff = proposition.diff({ propositionId: PROPOSITION_ID, rapporteurs: [DURAND_RENAMED] });

      expect(diff).toMatchObject([{ action: 'update', rapporteurs: [DURAND_RENAMED] }]);
    });

    it('keeps the name a block written by hand gives without flagging it', () => {
      const proposition = makeProposition({ hasManuallyEditedHtml: true });

      const diff = proposition.diff({ propositionId: PROPOSITION_ID, rapporteurs: [DURAND_RENAMED] });

      // the stored name still follows, for the block to print it once given back to the template
      expect(diff).toMatchObject([{ action: 'rename', rapporteurs: [DURAND_RENAMED] }]);
    });

    it('flags a block written by hand once another membre reports', () => {
      const proposition = makeProposition({ hasManuallyEditedHtml: true });

      const diff = proposition.diff({ propositionId: PROPOSITION_ID, rapporteurs: [DUPONT] });

      expect(diff).toMatchObject([{ action: 'outdate', rapporteurs: [DUPONT] }]);
    });

    it('knows a rapporteur stored before the ids were kept by name only', () => {
      const proposition = makeProposition({
        hasManuallyEditedHtml: true,
        rapporteurs: [{ id: null, name: DURAND.name }],
      });

      expect(proposition.diff({ propositionId: PROPOSITION_ID, rapporteurs: [DURAND] })).toEqual([]);
      expect(
        proposition.diff({ propositionId: PROPOSITION_ID, rapporteurs: [DURAND_RENAMED] }),
      ).toMatchObject([{ action: 'outdate' }]);
    });
  });

  describe('déport', () => {
    it('lets the generated sentence follow the déport', () => {
      const proposition = makeProposition();

      const diff = proposition.diff({ membresDeportes: [FORGET], propositionId: PROPOSITION_ID });

      expect(diff).toEqual([
        {
          action: 'updateDeports',
          membresDeportes: [FORGET],
          note: 'follow',
          propositionId: PROPOSITION_ID,
        },
      ]);
    });

    it('flags a text written in the procès-verbal rather than overwriting it', () => {
      const proposition = makeProposition({
        note: { html: '<p>Texte</p>', outdatedBy: null, status: 'EDITED' },
      });

      const diff = proposition.diff({ membresDeportes: [FORGET], propositionId: PROPOSITION_ID });

      expect(diff).toMatchObject([{ action: 'updateDeports', note: 'outdate', outdatedBy: 'DEPORT' }]);
    });

    it('flags a text written in the procès-verbal with the designation when only a name changes', () => {
      const proposition = makeProposition({
        membresDeportes: [FORGET],
        note: { html: '<p>Texte</p>', outdatedBy: null, status: 'EDITED' },
      });
      const renamed = { ...FORGET, name: 'M. le Bâtonnier FORGET' };

      const diff = proposition.diff({ membresDeportes: [renamed], propositionId: PROPOSITION_ID });

      expect(diff).toEqual([
        {
          action: 'updateDeports',
          membresDeportes: [renamed],
          note: 'outdate',
          outdatedBy: 'DESIGNATION',
          propositionId: PROPOSITION_ID,
        },
      ]);
    });

    it('lets the generated sentence follow a renamed membre without flagging it', () => {
      const proposition = makeProposition({ membresDeportes: [FORGET] });
      const renamed = { ...FORGET, name: 'M. le Bâtonnier FORGET' };

      const diff = proposition.diff({ membresDeportes: [renamed], propositionId: PROPOSITION_ID });

      expect(diff).toMatchObject([{ action: 'updateDeports', membresDeportes: [renamed], note: 'follow' }]);
    });

    it('turns a flagged designation into a déport change once a membre is added', () => {
      const proposition = makeProposition({
        membresDeportes: [FORGET],
        note: { html: '<p>Texte</p>', outdatedBy: 'DESIGNATION', status: 'EDITED' },
      });

      const diff = proposition.diff({ membresDeportes: [FORGET, DUPONT], propositionId: PROPOSITION_ID });

      expect(diff).toMatchObject([{ action: 'updateDeports', note: 'outdate', outdatedBy: 'DEPORT' }]);
    });

    it('keeps a flagged déport change when a membre is then renamed', () => {
      const proposition = makeProposition({
        membresDeportes: [FORGET],
        note: { html: '<p>Texte</p>', outdatedBy: 'DEPORT', status: 'EDITED' },
      });

      const diff = proposition.diff({
        membresDeportes: [{ ...FORGET, name: 'M. le Bâtonnier FORGET' }],
        propositionId: PROPOSITION_ID,
      });

      expect(diff).toMatchObject([{ action: 'updateDeports', note: 'outdate', outdatedBy: 'DEPORT' }]);
    });

    it('knows a membre stored before the ids were kept by name only', () => {
      const stored = { id: null, name: FORGET.name };
      const proposition = makeProposition({
        membresDeportes: [stored],
        note: { html: '<p>Texte</p>', outdatedBy: null, status: 'EDITED' },
      });

      expect(proposition.diff({ membresDeportes: [FORGET], propositionId: PROPOSITION_ID })).toEqual([]);
      expect(
        proposition.diff({
          membresDeportes: [{ ...FORGET, name: 'M. le Bâtonnier FORGET' }],
          propositionId: PROPOSITION_ID,
        }),
      ).toMatchObject([{ action: 'updateDeports', note: 'outdate', outdatedBy: 'DEPORT' }]);
    });

    it('flags a removed mention while membres remain déporté', () => {
      const proposition = makeProposition({
        membresDeportes: [FORGET],
        note: { html: null, outdatedBy: null, status: 'REMOVED' },
      });

      const diff = proposition.diff({
        membresDeportes: [FORGET, DUPONT],
        propositionId: PROPOSITION_ID,
      });

      expect(diff).toMatchObject([{ action: 'updateDeports', note: 'outdate' }]);
    });

    it('keeps a removed mention without flagging it when a membre déporté is only renamed', () => {
      const proposition = makeProposition({
        membresDeportes: [FORGET],
        note: { html: null, outdatedBy: null, status: 'REMOVED' },
      });
      const renamed = { ...FORGET, name: 'M. le Bâtonnier FORGET' };

      const diff = proposition.diff({ membresDeportes: [renamed], propositionId: PROPOSITION_ID });

      expect(diff).toEqual([
        {
          action: 'updateDeports',
          membresDeportes: [renamed],
          note: 'keep',
          propositionId: PROPOSITION_ID,
        },
      ]);
    });

    it('gives a removed mention back to the sentence once nobody is déporté', () => {
      const proposition = makeProposition({
        membresDeportes: [FORGET],
        note: { html: null, outdatedBy: null, status: 'REMOVED' },
      });

      const diff = proposition.diff({ membresDeportes: [], propositionId: PROPOSITION_ID });

      expect(diff).toMatchObject([{ action: 'updateDeports', membresDeportes: [], note: 'generate' }]);
    });

    it('reports the block and the mention apart when both change', () => {
      const proposition = makeProposition({ issue: { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' } });

      const diff = proposition.diff({
        issue: { comment: null, value: 'RETRAIT' },
        membresDeportes: [FORGET],
        propositionId: PROPOSITION_ID,
      });

      expect(diff.map(({ action }) => action)).toEqual(['update', 'updateDeports']);
    });
  });

  describe('note', () => {
    it('reads the text it was given', () => {
      const proposition = makeProposition({
        note: { html: '<p>Texte</p>', outdatedBy: null, status: 'EDITED' },
      });

      expect(proposition.readsNote('<p>Texte</p>')).toBe(true);
    });

    it('takes the same text again to settle a déport changed since', () => {
      const proposition = makeProposition({
        note: { html: '<p>Texte</p>', outdatedBy: 'DEPORT', status: 'EDITED' },
      });

      expect(proposition.readsNote('<p>Texte</p>')).toBe(false);
    });

    it('remembers a removal while a déport would print its sentence', () => {
      const proposition = makeProposition({ membresDeportes: [FORGET] });

      expect(proposition.noteStatusOnRemoval()).toBe('REMOVED');
    });

    it('goes back to the sentence when a text is removed from a proposition without déport', () => {
      const proposition = makeProposition({
        note: { html: '<p>Texte</p>', outdatedBy: null, status: 'EDITED' },
      });

      expect(proposition.noteStatusOnRemoval()).toBe('GENERATED');
    });

    it('has nothing to remove from an empty slot', () => {
      expect(makeProposition().noteStatusOnRemoval()).toBeNull();
      expect(
        makeProposition({
          membresDeportes: [FORGET],
          note: { html: null, outdatedBy: null, status: 'REMOVED' },
        }).noteStatusOnRemoval(),
      ).toBeNull();
    });

    it('removes again a removed mention to settle a déport changed since', () => {
      const proposition = makeProposition({
        membresDeportes: [FORGET],
        note: { html: null, outdatedBy: 'DEPORT', status: 'REMOVED' },
      });

      expect(proposition.noteStatusOnRemoval()).toBe('REMOVED');
    });
  });
});
