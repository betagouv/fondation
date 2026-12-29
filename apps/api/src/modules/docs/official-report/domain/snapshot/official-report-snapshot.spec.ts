import { DateOnly } from '../../../../../utils/date-only';
import { OfficialReportMembre } from '../official-report-membre';
import { OfficialReportMembresList } from '../official-report-membre-list';
import { OfficialReportPresidentDeSeance } from '../official-report-president-de-seance';
import { OfficialReportSecretaireDeSeance } from '../official-report-secretaire-de-seance';
import { OfficialReportSessionMeeting } from '../official-report-session-meeting';
import * as helpers from '../official-report-test-utils';
import { UpdateOfficialReportCommand } from '../official-report-types';

import { OfficialReportSnapshot, PlainOfficialReportSnapshot } from './official-report-snapshot';
import { OfficialReportSnapshotFile, PlainOfficialReportSnapshotFile } from './official-report-snapshot-file';

describe('OfficialReportSnapshot', () => {
  it('should have no difference with the same snapshot', () => {
    const { snapshot, update } = makeSnapshot();

    const { changed, diff } = snapshot.update(update);

    expect(changed).toBe(false);
    expect(diff.hasAny).toBe(false);
    expect(diff.intro).toBe('NOOP');
    expect(diff.conclusion).toBe('NOOP');
    expect(diff.files).toEqual([]);
  });

  it('should tell a change even when no rendered part falls behind', () => {
    const { snapshot, update } = makeSnapshot({ manuallyEditedPart: { conclusion: false, intro: false } });

    const { changed, diff } = snapshot.update({ ...update, hasRenunciation: !update.hasRenunciation });

    expect(changed).toBe(true);
    expect(diff.hasAny).toBe(false);
  });

  it('should tell an absence change', () => {
    const { snapshot, update } = makeSnapshot();
    const [first, ...others] = update.membres.toSortedArray();

    const { changed } = snapshot.update({
      ...update,
      membres: OfficialReportMembresList.from([
        OfficialReportMembre.from(helpers.makeMembre({ id: first!.id, isAbsent: true })),
        ...others,
      ]),
    });

    expect(changed).toBe(true);
  });

  it('should detect the président de séance difference', () => {
    const { snapshot, update } = makeSnapshot({
      presidentDeSeance: OfficialReportPresidentDeSeance.from(
        helpers.makePresidentDeSeance({
          id: `presidentDeSeance-0000`,
        }),
      ),
    });

    const updatePresidentDeSeance = OfficialReportPresidentDeSeance.from(
      helpers.makePresidentDeSeance({
        id: `presidentDeSeance-1001`,
      }),
    );

    const { diff, next } = snapshot.update({
      ...update,
      presidentDeSeance: updatePresidentDeSeance,
    });

    expect(next.presidentDeSeance.equals(updatePresidentDeSeance)).toBe(true);

    expect(diff.hasAny).toBe(true);
    expect(diff.intro).toBe('OUTDATED');
    expect(diff.conclusion).toBe('OUTDATED');
    expect(diff.files).toEqual([]);
  });

  it('should detect the secrétaire de séance difference', () => {
    const { snapshot, update } = makeSnapshot();

    const updateSecretaireDeSeance = OfficialReportSecretaireDeSeance.from(helpers.makeSecretaireDeSeance());
    const { diff, next } = snapshot.update({
      ...update,
      secretaireDeSeance: updateSecretaireDeSeance,
    });

    expect(next.secretaireDeSeance.equals(updateSecretaireDeSeance)).toBe(true);

    expect(diff.hasAny).toBe(true);
    expect(diff.intro).toBe('OUTDATED');
    expect(diff.conclusion).toBe('OUTDATED');
    expect(diff.files).toEqual([]);
  });

  it('should detect the hasRenunciation difference', () => {
    const { snapshot, update } = makeSnapshot({ hasRenunciation: true });
    expect(snapshot.meta.hasRenunciation).toBe(true);

    const { diff, next } = snapshot.update({
      ...update,
      hasRenunciation: false,
    });

    expect(next.hasRenunciation).toBe(false);

    expect(diff.hasAny).toBe(true);
    expect(diff.intro).toBe('OUTDATED');
    expect(diff.conclusion).toBe('NOOP');
    expect(diff.files).toEqual([]);
  });

  it('should detect the justiceDepartmentContactId difference', () => {
    const { snapshot, update } = makeSnapshot({ justiceDepartmentContactId: 1001n });

    const { diff, next } = snapshot.update({
      ...update,
      justiceDepartmentContactId: 2002n,
    });

    expect(next.justiceDepartmentContactId).toBe(2002n);

    expect(diff.hasAny).toBe(true);
    expect(diff.intro).toBe('OUTDATED');
    expect(diff.conclusion).toBe('NOOP');
    expect(diff.files).toEqual([]);
  });

  it('should detect the membres difference', () => {
    const { snapshot, update } = makeSnapshot({
      membres: OfficialReportMembresList.from(
        [0, 1].map((id) => OfficialReportMembre.from(helpers.makeMembre({ id: `membre-${id}` }))),
      ),
    });

    const updateMembres = OfficialReportMembresList.from(
      [1000, 1001].map((id) => OfficialReportMembre.from(helpers.makeMembre({ id: `membre-${id}` }))),
    );
    const { diff, next } = snapshot.update({
      ...update,
      membres: updateMembres,
    });

    expect(next.membres.equals(updateMembres)).toBe(true);

    expect(diff.hasAny).toBe(true);
    expect(diff.intro).toBe('OUTDATED');
    expect(diff.conclusion).toBe('NOOP');
    expect(diff.files).toEqual([]);
  });

  it('should detect the sessionMeeting difference', () => {
    const { snapshot, update } = makeSnapshot({
      sessionMeeting: OfficialReportSessionMeeting.from({
        date: DateOnly.fromJson({ year: 2026, month: 6, day: 2 }),
        startTime: { hours: 18, minutes: 0, seconds: 0 },
        endTime: { hours: 18, minutes: 10, seconds: 0 },
      }),
    });

    const updateSessionMeeting = OfficialReportSessionMeeting.from({
      date: DateOnly.fromJson({ year: 2026, month: 7, day: 2 }),
      startTime: { hours: 18, minutes: 0, seconds: 0 },
      endTime: { hours: 18, minutes: 10, seconds: 0 },
    });

    const { diff, next } = snapshot.update({
      ...update,
      sessionMeeting: updateSessionMeeting,
    });

    expect(next.sessionMeeting.equals(updateSessionMeeting)).toBe(true);

    expect(diff.hasAny).toBe(true);
    expect(diff.intro).toBe('OUTDATED');
    expect(diff.conclusion).toBe('NOOP');
    expect(diff.files).toEqual([]);
  });

  it('should detect the files difference', () => {
    const { snapshot, update, file } = makeSnapshot();

    const updatedFile = {
      ...file,
      outcome: { value: file.outcome.value, comment: 'an updated comment' },
    } satisfies PlainOfficialReportSnapshotFile;

    const { diff } = snapshot.update({
      ...update,
      files: [updatedFile],
    });

    const firstFile = diff.files[0]!;

    expect(firstFile.action).toBe('update');
    assert.ok(firstFile.action === 'update');

    expect(firstFile.nominationFileId).toBe(file.nominationFileId);
    expect(firstFile.outcome).toBe('VALIDATED');
    expect(firstFile.outcomeComment).toBe('an updated comment');

    expect(diff.hasAny).toBe(true);
    expect(diff.intro).toBe('NOOP');
    expect(diff.conclusion).toBe('NOOP');
  });

  describe('invalidate', () => {
    it('marks the intro outdated when the session date changed', () => {
      const { snapshot } = makeSnapshot();

      const diff = snapshot.invalidate({
        id: 'or-1',
        type: 'SessionDateUpdated',
        payload: {
          sessionId: 'session-1',
          currentDate: { year: 2027, month: 1, day: 1 },
          previousDate: { year: 2027, month: 1, day: 2 },
        },
      });

      expect(diff.intro).toBe('OUTDATED');
      expect(diff.conclusion).toBe('NOOP');
      expect(diff.hasAny).toBe(true);
    });

    it('marks the intro outdated when the session date was null', () => {
      const { snapshot } = makeSnapshot();

      const diff = snapshot.invalidate({
        id: 'or-1',
        type: 'SessionDateUpdated',
        payload: {
          sessionId: 'session-1',
          currentDate: { year: 2027, month: 1, day: 1 },
          previousDate: null,
        },
      });

      expect(diff.intro).toBe('OUTDATED');
    });

    it('does nothing when the session date is unchanged', () => {
      const { snapshot } = makeSnapshot({
        ordreDuJour: {
          id: 'ordreDuJour-1',
          formation: 'SIEGE',
          date: new DateOnly(2026, 3, 1),
          session: {
            id: 'session-1',
            date: new DateOnly(2026, 2, 20),
          },
        },
        sessionMeeting: OfficialReportSessionMeeting.from({
          date: DateOnly.fromJson({ year: 2026, month: 4, day: 10 }),
          startTime: { hours: 18, minutes: 0, seconds: 0 },
          endTime: { hours: 18, minutes: 10, seconds: 0 },
        }),
      });

      const diff = snapshot.invalidate({
        id: 'or-1',
        type: 'SessionDateUpdated',
        payload: {
          sessionId: 'session-1',
          currentDate: { year: 2026, month: 2, day: 20 },
          previousDate: { year: 2026, month: 2, day: 20 },
        },
      });

      expect(diff.hasAny).toBe(false);
    });

    it('marks the intro outdated when the ordre du jour date changed', () => {
      const { snapshot } = makeSnapshot();

      const diff = snapshot.invalidate({
        id: 'or-1',
        type: 'OrdreDuJourDateUpdated',
        payload: {
          currentDate: { year: 2027, month: 1, day: 1 },
          ordreDuJourId: 'ordreDuJour-1',
          previousDate: { year: 2027, month: 1, day: 2 },
        },
      });

      expect(diff.intro).toBe('OUTDATED');
      expect(diff.hasAny).toBe(true);
    });

    it('should detect unknown file', () => {
      const { snapshot } = makeSnapshot({
        files: new Map([
          [
            'file-1',
            OfficialReportSnapshotFile.from({
              hasManuallyEditedHtml: true,
              nominationFileId: 'file-1',
              note: { html: null, outdatedBy: null, status: 'GENERATED' },
              membresDeportes: [],
              outcome: { value: 'VALIDATED', comment: null },
              rapporteurs: [helpers.JOHN_DOE],
            }),
          ],
        ]),
      });

      const diff = snapshot.invalidate({
        id: 'or-1',
        type: 'OrdreDuJourNominationFilesUpdated',
        payload: {
          files: [
            {
              membresDeportes: [],
              nominationFileId: `file-1`,
              outcome: { value: 'VALIDATED', comment: null },
              rapporteurs: [helpers.JOHN_DOE],
            },
            {
              membresDeportes: [],
              nominationFileId: `file-2`,
              outcome: { value: 'VALIDATED', comment: null },
              rapporteurs: [helpers.JOHN_DOE],
            },
          ],
        },
      });

      const fileToCreate = diff.files.find((x) => x.action === 'create');
      expect(fileToCreate?.nominationFileId).toBe('file-2');

      expect(diff).toMatchObject({ intro: 'NOOP', conclusion: 'NOOP', hasAny: true });
    });

    it('does nothing when the ordre du jour nomination files are unchanged', () => {
      const { snapshot, file } = makeSnapshot();

      const diff = snapshot.invalidate({
        id: 'or-1',
        type: 'OrdreDuJourNominationFilesUpdated',
        payload: {
          files: [
            {
              membresDeportes: file.membresDeportes,
              nominationFileId: file.nominationFileId,
              outcome: file.outcome,
              rapporteurs: file.rapporteurs,
            },
          ],
        },
      });

      expect(diff.hasAny).toBe(false);
    });

    it('flags an outcome change on a generated file as update', () => {
      const { snapshot } = makeSnapshot();
      const diff = snapshot.invalidate({
        id: 'or-1',
        type: 'NominationFilesOutcomeUpdated',
        payload: { files: [{ nominationFileId: 'file-1', outcome: { value: 'WITHDRAWN', comment: null } }] },
      });

      const fileToUpdate = diff.files.find(
        (f): f is Extract<typeof f, { outcome: unknown }> => f.action === 'update',
      );
      expect(fileToUpdate?.outcome).toBe('WITHDRAWN');
      expect(fileToUpdate?.outcomeComment).toBeNull();

      expect(diff).toMatchObject({ intro: 'NOOP', conclusion: 'NOOP', hasAny: true });
    });

    it('keeps the other files of the official report when a single outcome changes', () => {
      const { snapshot } = makeSnapshot({
        files: new Map(
          ['file-1', 'file-2'].map((nominationFileId) => [
            nominationFileId,
            OfficialReportSnapshotFile.from({
              nominationFileId,
              hasManuallyEditedHtml: false,
              note: { html: null, outdatedBy: null, status: 'GENERATED' },
              membresDeportes: [],
              outcome: { value: 'VALIDATED', comment: null },
              rapporteurs: [helpers.JOHN_DOE],
            }),
          ]),
        ),
      });

      const diff = snapshot.invalidate({
        id: 'or-1',
        type: 'NominationFilesOutcomeUpdated',
        payload: { files: [{ nominationFileId: 'file-1', outcome: { value: 'WITHDRAWN', comment: null } }] },
      });

      expect(diff.files.map((file) => file.action)).toEqual(['update']);
    });

    it('flags an outcome change on a manually edited file as OUTDATED', () => {
      const { snapshot } = makeSnapshot({
        files: new Map([
          [
            'file-1',
            OfficialReportSnapshotFile.from({
              nominationFileId: 'file-1',
              hasManuallyEditedHtml: true,
              note: { html: null, outdatedBy: null, status: 'GENERATED' },
              membresDeportes: [],
              rapporteurs: [helpers.JOHN_DOE],
              outcome: { value: 'VALIDATED', comment: null },
            }),
          ],
        ]),
      });

      const diff = snapshot.invalidate({
        id: 'or-1',
        type: 'NominationFilesOutcomeUpdated',
        payload: {
          files: [{ nominationFileId: 'file-1', outcome: { value: 'WITHDRAWN', comment: null } }],
        },
      });

      const fileToOutdate = diff.files.find(
        (file): file is Extract<typeof file, { outcome: unknown }> => file.action === 'outdate',
      );
      expect(fileToOutdate?.outcome).toBe('WITHDRAWN');
      expect(fileToOutdate?.outcomeComment).toBeNull();

      expect(diff).toMatchObject({ intro: 'NOOP', conclusion: 'NOOP', hasAny: true });
    });

    it('should delete a file', () => {
      const { snapshot } = makeSnapshot();
      const diff = snapshot.invalidate({
        id: 'or-1',
        type: 'OrdreDuJourNominationFilesUpdated',
        payload: {
          files: [
            {
              membresDeportes: [],
              nominationFileId: 'file-2',
              outcome: { value: 'VALIDATED', comment: null },
              rapporteurs: [],
            },
          ],
        },
      });

      expect(diff.files).toContainEqual({ action: 'delete', nominationFileId: 'file-1' });
    });

    it('follows the déport of the files it holds only', () => {
      const FORGET = { id: 'membre-forget', name: 'M. Paul FORGET' };
      const { snapshot } = makeSnapshot();

      const diff = snapshot.invalidate({
        id: 'or-1',
        type: 'NominationFilesDeportsUpdated',
        payload: {
          files: [
            { membresDeportes: [FORGET], nominationFileId: 'file-1' },
            { membresDeportes: [FORGET], nominationFileId: 'file-2' },
          ],
        },
      });

      expect(diff.files).toEqual([
        { action: 'updateDeports', membresDeportes: [FORGET], nominationFileId: 'file-1', note: 'follow' },
      ]);
    });
  });
});

function makeSnapshot(props: Partial<PlainOfficialReportSnapshot> = {}) {
  const file = {
    nominationFileId: 'file-1',
    hasManuallyEditedHtml: false,
    note: { html: null, outdatedBy: null, status: 'GENERATED' },
    outcome: { value: 'VALIDATED', comment: null },
    membresDeportes: [],
    rapporteurs: [helpers.JOHN_DOE],
  } as const satisfies PlainOfficialReportSnapshotFile;

  const snapshot = OfficialReportSnapshot.from(
    helpers.makeSnapshot({
      files: new Map([file].map((f) => [f.nominationFileId, OfficialReportSnapshotFile.from(f)])),
      manuallyEditedPart: { intro: true, conclusion: true },
      ...props,
    }),
  );

  const update: UpdateOfficialReportCommand['officialReport'] = {
    files: [file],
    hasRenunciation: snapshot.meta.hasRenunciation,
    justiceDepartmentContactId: snapshot.meta.justiceDepartmentContactId,
    membres: snapshot.meta.membres,
    ordreDuJour: snapshot.meta.ordreDuJour,
    presidentDeSeance: snapshot.meta.presidentDeSeance,
    secretaireDeSeance: snapshot.meta.secretaireDeSeance,
    sessionMeeting: snapshot.meta.sessionMeeting,
  };

  return { file, snapshot, update };
}
