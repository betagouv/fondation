import * as assert from 'node:assert';

import { DateOnly } from '../../../../utils/date-only';
import { makeId } from '../../../../utils/id';

import {
  OrdreDuJourSnapshot,
  type OrdreDuJourSnapshotPresidentDeSeance,
  type OrdreDuJourSnapshotFile,
} from './ordre-du-jour-snapshot';

const MAS = { id: 'user-mas', name: 'Mme Jeanne MAS' };
const JARRE = { id: 'user-jarre', name: 'M. Jean-Michel JARRE' };

const BERGER = { firstName: 'Michel', id: 'user-berger', lastName: 'BERGER' };

function makeSnapshot(
  nominationFiles: readonly OrdreDuJourSnapshotFile[],
  presidentDeSeance: OrdreDuJourSnapshotPresidentDeSeance = BERGER,
): OrdreDuJourSnapshot {
  return OrdreDuJourSnapshot.from({
    date: DateOnly.fromJson({ year: 2026, month: 8, day: 1 }),
    nominationFiles,
    ordreDuJourId: makeId('OrdreDuJourId'),
    presidentDeSeance,
    sessionMeetingDate: DateOnly.fromJson({ year: 2026, month: 8, day: 1 }),
  });
}

describe('OrdreDuJourSnapshot', () => {
  it('should detect a change in reporters', () => {
    const snapshot = makeSnapshot([
      { id: 1n, isManuallyEdited: false, nominationFileId: 'nf-1', reporters: [MAS, JARRE] },
      { id: 2n, isManuallyEdited: false, nominationFileId: 'nf-2', reporters: [JARRE] },
    ]);

    const diff = snapshot.diffReporters({ nominationFiles: [{ id: 'nf-1', reporters: [JARRE] }] });

    assert.ok(diff.hasAny);
    expect(diff.updated).toEqual([
      { isManuallyEdited: false, nominationFileId: 'nf-1', reporters: [JARRE], whoChanged: true },
    ]);
  });

  it('should not report any change, when none is made', () => {
    const snapshot = makeSnapshot([
      { id: 1n, isManuallyEdited: false, nominationFileId: 'nf-1', reporters: [MAS, JARRE] },
    ]);

    const diff = snapshot.diffReporters({ nominationFiles: [{ id: 'nf-1', reporters: [MAS, JARRE] }] });

    expect(diff.hasAny).toBe(false);
  });

  it('should tell a block written by hand apart', () => {
    const snapshot = makeSnapshot([
      { id: 1n, isManuallyEdited: true, nominationFileId: 'nf-1', reporters: [JARRE] },
    ]);

    const diff = snapshot.diffReporters({ nominationFiles: [{ id: 'nf-1', reporters: [MAS] }] });

    assert.ok(diff.hasAny);
    expect(diff.updated).toEqual([
      { isManuallyEdited: true, nominationFileId: 'nf-1', reporters: [MAS], whoChanged: true },
    ]);
  });

  it('should tell a renamed reporter from a new one', () => {
    const snapshot = makeSnapshot([
      { id: 1n, isManuallyEdited: true, nominationFileId: 'nf-1', reporters: [MAS] },
    ]);
    const renamed = { ...MAS, name: 'Mme Jeanne MAS-DUPONT' };

    const diff = snapshot.diffReporters({ nominationFiles: [{ id: 'nf-1', reporters: [renamed] }] });

    assert.ok(diff.hasAny);
    expect(diff.updated).toEqual([
      { isManuallyEdited: true, nominationFileId: 'nf-1', reporters: [renamed], whoChanged: false },
    ]);
  });

  it('should know a reporter stored without id by name', () => {
    const snapshot = makeSnapshot([
      { id: 1n, isManuallyEdited: true, nominationFileId: 'nf-1', reporters: [{ id: null, name: MAS.name }] },
    ]);

    const sameName = snapshot.diffReporters({ nominationFiles: [{ id: 'nf-1', reporters: [MAS] }] });
    const otherName = snapshot.diffReporters({
      nominationFiles: [{ id: 'nf-1', reporters: [{ ...MAS, name: 'Mme Jeanne MAS-DUPONT' }] }],
    });

    expect(sameName.hasAny).toBe(false);
    assert.ok(otherName.hasAny);
    expect(otherName.updated[0]?.whoChanged).toBe(true);
  });

  it('should tell its président de séance bears another name today', () => {
    const snapshot = makeSnapshot([]);

    expect(snapshot.isPresidentDeSeanceRenamed({ ...BERGER, lastName: 'BERGER-GALL' })).toBe(true);
    expect(snapshot.isPresidentDeSeanceRenamed(BERGER)).toBe(false);
  });

  it('should not take a member of the same name for a président de séance whose account was deleted', () => {
    const snapshot = makeSnapshot([], { ...BERGER, id: null });

    expect(snapshot.isPresidentDeSeanceRenamed({ ...BERGER, lastName: 'BERGER-GALL' })).toBe(false);
  });
});
