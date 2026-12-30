import * as assert from 'node:assert';

import { DateOnly } from '../../../../utils/date-only';
import { makeId } from '../../../../utils/id';

import {
  OrdreDuJourSnapshot,
  type OrdreDuJourSnapshotPresidentDeSeance,
  type OrdreDuJourSnapshotProposition,
} from './ordre-du-jour-snapshot';

const MAS = { id: 'user-mas', name: 'Mme Jeanne MAS' };
const JARRE = { id: 'user-jarre', name: 'M. Jean-Michel JARRE' };

const BERGER = { firstName: 'Michel', id: 'user-berger', lastName: 'BERGER' };

function makeSnapshot(
  propositions: readonly OrdreDuJourSnapshotProposition[],
  presidentDeSeance: OrdreDuJourSnapshotPresidentDeSeance = BERGER,
): OrdreDuJourSnapshot {
  return OrdreDuJourSnapshot.from({
    date: DateOnly.fromJson({ year: 2026, month: 8, day: 1 }),
    ordreDuJourId: makeId('OrdreDuJourId'),
    presidentDeSeance,
    propositions,
    sessionMeetingDate: DateOnly.fromJson({ year: 2026, month: 8, day: 1 }),
  });
}

describe('OrdreDuJourSnapshot', () => {
  it('should detect a change in rapporteurs', () => {
    const snapshot = makeSnapshot([
      { id: 1n, isManuallyEdited: false, propositionId: 'proposition-1', rapporteurs: [MAS, JARRE] },
      { id: 2n, isManuallyEdited: false, propositionId: 'proposition-2', rapporteurs: [JARRE] },
    ]);

    const diff = snapshot.diffRapporteurs({ propositions: [{ id: 'proposition-1', rapporteurs: [JARRE] }] });

    assert.ok(diff.hasAny);
    expect(diff.updated).toEqual([
      { isManuallyEdited: false, propositionId: 'proposition-1', rapporteurs: [JARRE], whoChanged: true },
    ]);
  });

  it('should not report any change, when none is made', () => {
    const snapshot = makeSnapshot([
      { id: 1n, isManuallyEdited: false, propositionId: 'proposition-1', rapporteurs: [MAS, JARRE] },
    ]);

    const diff = snapshot.diffRapporteurs({
      propositions: [{ id: 'proposition-1', rapporteurs: [MAS, JARRE] }],
    });

    expect(diff.hasAny).toBe(false);
  });

  it('should tell a block written by hand apart', () => {
    const snapshot = makeSnapshot([
      { id: 1n, isManuallyEdited: true, propositionId: 'proposition-1', rapporteurs: [JARRE] },
    ]);

    const diff = snapshot.diffRapporteurs({ propositions: [{ id: 'proposition-1', rapporteurs: [MAS] }] });

    assert.ok(diff.hasAny);
    expect(diff.updated).toEqual([
      { isManuallyEdited: true, propositionId: 'proposition-1', rapporteurs: [MAS], whoChanged: true },
    ]);
  });

  it('should tell a renamed rapporteur from a new one', () => {
    const snapshot = makeSnapshot([
      { id: 1n, isManuallyEdited: true, propositionId: 'proposition-1', rapporteurs: [MAS] },
    ]);
    const renamed = { ...MAS, name: 'Mme Jeanne MAS-DUPONT' };

    const diff = snapshot.diffRapporteurs({
      propositions: [{ id: 'proposition-1', rapporteurs: [renamed] }],
    });

    assert.ok(diff.hasAny);
    expect(diff.updated).toEqual([
      { isManuallyEdited: true, propositionId: 'proposition-1', rapporteurs: [renamed], whoChanged: false },
    ]);
  });

  it('should know a rapporteur stored without id by name', () => {
    const snapshot = makeSnapshot([
      {
        id: 1n,
        isManuallyEdited: true,
        propositionId: 'proposition-1',
        rapporteurs: [{ id: null, name: MAS.name }],
      },
    ]);

    const sameName = snapshot.diffRapporteurs({
      propositions: [{ id: 'proposition-1', rapporteurs: [MAS] }],
    });
    const otherName = snapshot.diffRapporteurs({
      propositions: [{ id: 'proposition-1', rapporteurs: [{ ...MAS, name: 'Mme Jeanne MAS-DUPONT' }] }],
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

  it('should not take a membre of the same name for a président de séance whose account was deleted', () => {
    const snapshot = makeSnapshot([], { ...BERGER, id: null });

    expect(snapshot.isPresidentDeSeanceRenamed({ ...BERGER, lastName: 'BERGER-GALL' })).toBe(false);
  });
});
