import {
  OfficialReportSnapshotFile,
  type PlainOfficialReportSnapshotFile,
} from './official-report-snapshot-file';

const NOMINATION_FILE_ID = 'nomination-file-id';
const FORGET = { id: 'membre-forget', name: 'M. Paul FORGET' };
const DUPONT = { id: 'membre-dupont', name: 'Mme Anne DUPONT' };
const DURAND = { id: 'membre-durand', name: 'Madame Camille DURAND' };
const DURAND_RENAMED = { ...DURAND, name: 'Madame Camille DURAND-MARTIN' };

function makeFile(overrides: Partial<PlainOfficialReportSnapshotFile> = {}): OfficialReportSnapshotFile {
  return OfficialReportSnapshotFile.from({
    hasManuallyEditedHtml: false,
    membresDeportes: [],
    nominationFileId: NOMINATION_FILE_ID,
    note: { html: null, outdatedBy: null, status: 'GENERATED' },
    outcome: { comment: null, value: 'SUSPENDED' },
    rapporteurs: [DURAND],
    ...overrides,
  });
}

describe('OfficialReportSnapshotFile', () => {
  it('keeps the suspension it reported when the file gets a final outcome', () => {
    const file = makeFile({ outcome: { comment: null, value: 'SUSPENDED' } });

    const diff = file.diff({
      nominationFileId: NOMINATION_FILE_ID,
      outcome: { comment: null, value: 'VALIDATED' },
    });

    expect(diff).toEqual([]);
  });

  it('still follows a suspended file that stays suspended', () => {
    const file = makeFile({ outcome: { comment: null, value: 'SUSPENDED' } });

    const diff = file.diff({
      nominationFileId: NOMINATION_FILE_ID,
      outcome: { comment: 'en attente du complément', value: 'SUSPENDED' },
    });

    expect(diff.map(({ action }) => action)).toEqual(['update']);
  });

  it('follows a file whose final outcome changed', () => {
    const file = makeFile({ outcome: { comment: null, value: 'VALIDATED' } });

    const diff = file.diff({
      nominationFileId: NOMINATION_FILE_ID,
      outcome: { comment: 'motivation', value: 'NON_VALIDATED' },
    });

    expect(diff.map(({ action }) => action)).toEqual(['update']);
  });

  it('outdates a manually edited block rather than overwriting it', () => {
    const file = makeFile({
      hasManuallyEditedHtml: true,
      outcome: { comment: null, value: 'VALIDATED' },
    });

    const diff = file.diff({
      nominationFileId: NOMINATION_FILE_ID,
      outcome: { comment: 'motivation', value: 'NON_VALIDATED' },
    });

    expect(diff.map(({ action }) => action)).toEqual(['outdate']);
  });

  it('ignores an unchanged file', () => {
    const file = makeFile({
      membresDeportes: [FORGET],
      outcome: { comment: null, value: 'VALIDATED' },
    });

    const diff = file.diff({
      membresDeportes: [FORGET],
      nominationFileId: NOMINATION_FILE_ID,
      outcome: { comment: null, value: 'VALIDATED' },
      rapporteurs: [DURAND],
    });

    expect(diff).toEqual([]);
  });

  describe('rapporteurs', () => {
    it('lets a generated block follow a renamed rapporteur', () => {
      const file = makeFile();

      const diff = file.diff({ nominationFileId: NOMINATION_FILE_ID, rapporteurs: [DURAND_RENAMED] });

      expect(diff).toMatchObject([{ action: 'update', rapporteurs: [DURAND_RENAMED] }]);
    });

    it('keeps the name a block written by hand gives without flagging it', () => {
      const file = makeFile({ hasManuallyEditedHtml: true });

      const diff = file.diff({ nominationFileId: NOMINATION_FILE_ID, rapporteurs: [DURAND_RENAMED] });

      // the stored name still follows, for the block to print it once given back to the template
      expect(diff).toMatchObject([{ action: 'rename', rapporteurs: [DURAND_RENAMED] }]);
    });

    it('flags a block written by hand once another membre reports', () => {
      const file = makeFile({ hasManuallyEditedHtml: true });

      const diff = file.diff({ nominationFileId: NOMINATION_FILE_ID, rapporteurs: [DUPONT] });

      expect(diff).toMatchObject([{ action: 'outdate', rapporteurs: [DUPONT] }]);
    });

    it('knows a rapporteur stored before the ids were kept by name only', () => {
      const file = makeFile({ hasManuallyEditedHtml: true, rapporteurs: [{ id: null, name: DURAND.name }] });

      expect(file.diff({ nominationFileId: NOMINATION_FILE_ID, rapporteurs: [DURAND] })).toEqual([]);
      expect(
        file.diff({ nominationFileId: NOMINATION_FILE_ID, rapporteurs: [DURAND_RENAMED] }),
      ).toMatchObject([{ action: 'outdate' }]);
    });
  });

  describe('déport', () => {
    it('lets the generated sentence follow the déport', () => {
      const file = makeFile();

      const diff = file.diff({ membresDeportes: [FORGET], nominationFileId: NOMINATION_FILE_ID });

      expect(diff).toEqual([
        {
          action: 'updateDeports',
          membresDeportes: [FORGET],
          nominationFileId: NOMINATION_FILE_ID,
          note: 'follow',
        },
      ]);
    });

    it('flags a text written in the report rather than overwriting it', () => {
      const file = makeFile({ note: { html: '<p>Texte</p>', outdatedBy: null, status: 'EDITED' } });

      const diff = file.diff({ membresDeportes: [FORGET], nominationFileId: NOMINATION_FILE_ID });

      expect(diff).toMatchObject([{ action: 'updateDeports', note: 'outdate', outdatedBy: 'DEPORT' }]);
    });

    it('flags a text written in the report with the designation when only a name changes', () => {
      const file = makeFile({
        membresDeportes: [FORGET],
        note: { html: '<p>Texte</p>', outdatedBy: null, status: 'EDITED' },
      });
      const renamed = { ...FORGET, name: 'M. le Bâtonnier FORGET' };

      const diff = file.diff({ membresDeportes: [renamed], nominationFileId: NOMINATION_FILE_ID });

      expect(diff).toEqual([
        {
          action: 'updateDeports',
          membresDeportes: [renamed],
          nominationFileId: NOMINATION_FILE_ID,
          note: 'outdate',
          outdatedBy: 'DESIGNATION',
        },
      ]);
    });

    it('lets the generated sentence follow a renamed membre without flagging it', () => {
      const file = makeFile({ membresDeportes: [FORGET] });
      const renamed = { ...FORGET, name: 'M. le Bâtonnier FORGET' };

      const diff = file.diff({ membresDeportes: [renamed], nominationFileId: NOMINATION_FILE_ID });

      expect(diff).toMatchObject([{ action: 'updateDeports', membresDeportes: [renamed], note: 'follow' }]);
    });

    it('turns a flagged designation into a déport change once a membre is added', () => {
      const file = makeFile({
        membresDeportes: [FORGET],
        note: { html: '<p>Texte</p>', outdatedBy: 'DESIGNATION', status: 'EDITED' },
      });

      const diff = file.diff({ membresDeportes: [FORGET, DUPONT], nominationFileId: NOMINATION_FILE_ID });

      expect(diff).toMatchObject([{ action: 'updateDeports', note: 'outdate', outdatedBy: 'DEPORT' }]);
    });

    it('keeps a flagged déport change when a membre is then renamed', () => {
      const file = makeFile({
        membresDeportes: [FORGET],
        note: { html: '<p>Texte</p>', outdatedBy: 'DEPORT', status: 'EDITED' },
      });

      const diff = file.diff({
        membresDeportes: [{ ...FORGET, name: 'M. le Bâtonnier FORGET' }],
        nominationFileId: NOMINATION_FILE_ID,
      });

      expect(diff).toMatchObject([{ action: 'updateDeports', note: 'outdate', outdatedBy: 'DEPORT' }]);
    });

    it('knows a membre stored before the ids were kept by name only', () => {
      const stored = { id: null, name: FORGET.name };
      const file = makeFile({
        membresDeportes: [stored],
        note: { html: '<p>Texte</p>', outdatedBy: null, status: 'EDITED' },
      });

      expect(file.diff({ membresDeportes: [FORGET], nominationFileId: NOMINATION_FILE_ID })).toEqual([]);
      expect(
        file.diff({
          membresDeportes: [{ ...FORGET, name: 'M. le Bâtonnier FORGET' }],
          nominationFileId: NOMINATION_FILE_ID,
        }),
      ).toMatchObject([{ action: 'updateDeports', note: 'outdate', outdatedBy: 'DEPORT' }]);
    });

    it('flags a removed mention while membres remain déporté', () => {
      const file = makeFile({
        membresDeportes: [FORGET],
        note: { html: null, outdatedBy: null, status: 'REMOVED' },
      });

      const diff = file.diff({
        membresDeportes: [FORGET, DUPONT],
        nominationFileId: NOMINATION_FILE_ID,
      });

      expect(diff).toMatchObject([{ action: 'updateDeports', note: 'outdate' }]);
    });

    it('keeps a removed mention without flagging it when a membre déporté is only renamed', () => {
      const file = makeFile({
        membresDeportes: [FORGET],
        note: { html: null, outdatedBy: null, status: 'REMOVED' },
      });
      const renamed = { ...FORGET, name: 'M. le Bâtonnier FORGET' };

      const diff = file.diff({ membresDeportes: [renamed], nominationFileId: NOMINATION_FILE_ID });

      expect(diff).toEqual([
        {
          action: 'updateDeports',
          membresDeportes: [renamed],
          nominationFileId: NOMINATION_FILE_ID,
          note: 'keep',
        },
      ]);
    });

    it('gives a removed mention back to the sentence once nobody is déporté', () => {
      const file = makeFile({
        membresDeportes: [FORGET],
        note: { html: null, outdatedBy: null, status: 'REMOVED' },
      });

      const diff = file.diff({ membresDeportes: [], nominationFileId: NOMINATION_FILE_ID });

      expect(diff).toMatchObject([{ action: 'updateDeports', membresDeportes: [], note: 'generate' }]);
    });

    it('reports the block and the mention apart when both change', () => {
      const file = makeFile({ outcome: { comment: null, value: 'VALIDATED' } });

      const diff = file.diff({
        membresDeportes: [FORGET],
        nominationFileId: NOMINATION_FILE_ID,
        outcome: { comment: null, value: 'WITHDRAWN' },
      });

      expect(diff.map(({ action }) => action)).toEqual(['update', 'updateDeports']);
    });
  });

  describe('note', () => {
    it('reads the text it was given', () => {
      const file = makeFile({ note: { html: '<p>Texte</p>', outdatedBy: null, status: 'EDITED' } });

      expect(file.readsNote('<p>Texte</p>')).toBe(true);
    });

    it('takes the same text again to settle a déport changed since', () => {
      const file = makeFile({ note: { html: '<p>Texte</p>', outdatedBy: 'DEPORT', status: 'EDITED' } });

      expect(file.readsNote('<p>Texte</p>')).toBe(false);
    });

    it('remembers a removal while a déport would print its sentence', () => {
      const file = makeFile({ membresDeportes: [FORGET] });

      expect(file.noteStatusOnRemoval()).toBe('REMOVED');
    });

    it('goes back to the sentence when a text is removed from a file without déport', () => {
      const file = makeFile({ note: { html: '<p>Texte</p>', outdatedBy: null, status: 'EDITED' } });

      expect(file.noteStatusOnRemoval()).toBe('GENERATED');
    });

    it('has nothing to remove from an empty slot', () => {
      expect(makeFile().noteStatusOnRemoval()).toBeNull();
      expect(
        makeFile({
          membresDeportes: [FORGET],
          note: { html: null, outdatedBy: null, status: 'REMOVED' },
        }).noteStatusOnRemoval(),
      ).toBeNull();
    });

    it('removes again a removed mention to settle a déport changed since', () => {
      const file = makeFile({
        membresDeportes: [FORGET],
        note: { html: null, outdatedBy: 'DEPORT', status: 'REMOVED' },
      });

      expect(file.noteStatusOnRemoval()).toBe('REMOVED');
    });
  });
});
