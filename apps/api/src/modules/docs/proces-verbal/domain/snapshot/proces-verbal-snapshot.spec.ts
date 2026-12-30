import { DateOnly } from '../../../../../utils/date-only';
import { ProcesVerbalMembre } from '../proces-verbal-membre';
import { ProcesVerbalMembresList } from '../proces-verbal-membre-list';
import { ProcesVerbalPresidentDeSeance } from '../proces-verbal-president-de-seance';
import { ProcesVerbalSecretaireDeSeance } from '../proces-verbal-secretaire-de-seance';
import { ProcesVerbalSessionMeeting } from '../proces-verbal-session-meeting';
import * as helpers from '../proces-verbal-test-utils';
import { UpdateProcesVerbalCommand } from '../proces-verbal-types';

import { PlainProcesVerbalSnapshot, ProcesVerbalSnapshot } from './proces-verbal-snapshot';
import {
  PlainProcesVerbalSnapshotProposition,
  ProcesVerbalSnapshotProposition,
} from './proces-verbal-snapshot-proposition';

describe('ProcesVerbalSnapshot', () => {
  it('should have no difference with the same snapshot', () => {
    const { snapshot, update } = makeSnapshot();

    const { changed, diff } = snapshot.update(update);

    expect(changed).toBe(false);
    expect(diff.hasAny).toBe(false);
    expect(diff.intro).toBe('NOOP');
    expect(diff.conclusion).toBe('NOOP');
    expect(diff.propositions).toEqual([]);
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
      membres: ProcesVerbalMembresList.from([
        ProcesVerbalMembre.from(helpers.makeMembre({ id: first!.id, isAbsent: true })),
        ...others,
      ]),
    });

    expect(changed).toBe(true);
  });

  it('should detect the président de séance difference', () => {
    const { snapshot, update } = makeSnapshot({
      presidentDeSeance: ProcesVerbalPresidentDeSeance.from(
        helpers.makePresidentDeSeance({
          id: `presidentDeSeance-0000`,
        }),
      ),
    });

    const updatePresidentDeSeance = ProcesVerbalPresidentDeSeance.from(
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
    expect(diff.propositions).toEqual([]);
  });

  it('should detect the secrétaire de séance difference', () => {
    const { snapshot, update } = makeSnapshot();

    const updateSecretaireDeSeance = ProcesVerbalSecretaireDeSeance.from(helpers.makeSecretaireDeSeance());
    const { diff, next } = snapshot.update({
      ...update,
      secretaireDeSeance: updateSecretaireDeSeance,
    });

    expect(next.secretaireDeSeance.equals(updateSecretaireDeSeance)).toBe(true);

    expect(diff.hasAny).toBe(true);
    expect(diff.intro).toBe('OUTDATED');
    expect(diff.conclusion).toBe('OUTDATED');
    expect(diff.propositions).toEqual([]);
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
    expect(diff.propositions).toEqual([]);
  });

  it('should detect the representantDsjId difference', () => {
    const { snapshot, update } = makeSnapshot({ representantDsjId: 1001n });

    const { diff, next } = snapshot.update({
      ...update,
      representantDsjId: 2002n,
    });

    expect(next.representantDsjId).toBe(2002n);

    expect(diff.hasAny).toBe(true);
    expect(diff.intro).toBe('OUTDATED');
    expect(diff.conclusion).toBe('NOOP');
    expect(diff.propositions).toEqual([]);
  });

  it('should detect the membres difference', () => {
    const { snapshot, update } = makeSnapshot({
      membres: ProcesVerbalMembresList.from(
        [0, 1].map((id) => ProcesVerbalMembre.from(helpers.makeMembre({ id: `membre-${id}` }))),
      ),
    });

    const updateMembres = ProcesVerbalMembresList.from(
      [1000, 1001].map((id) => ProcesVerbalMembre.from(helpers.makeMembre({ id: `membre-${id}` }))),
    );
    const { diff, next } = snapshot.update({
      ...update,
      membres: updateMembres,
    });

    expect(next.membres.equals(updateMembres)).toBe(true);

    expect(diff.hasAny).toBe(true);
    expect(diff.intro).toBe('OUTDATED');
    expect(diff.conclusion).toBe('NOOP');
    expect(diff.propositions).toEqual([]);
  });

  it('should detect the sessionMeeting difference', () => {
    const { snapshot, update } = makeSnapshot({
      sessionMeeting: ProcesVerbalSessionMeeting.from({
        date: DateOnly.fromJson({ year: 2026, month: 6, day: 2 }),
        startTime: { hours: 18, minutes: 0, seconds: 0 },
        endTime: { hours: 18, minutes: 10, seconds: 0 },
      }),
    });

    const updateSessionMeeting = ProcesVerbalSessionMeeting.from({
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
    expect(diff.propositions).toEqual([]);
  });

  it('should detect the propositions difference', () => {
    const { snapshot, update, proposition } = makeSnapshot();

    const updatedProposition = {
      ...proposition,
      issue: { value: proposition.issue.value, comment: 'an updated comment' },
    } satisfies PlainProcesVerbalSnapshotProposition;

    const { diff } = snapshot.update({
      ...update,
      propositions: [updatedProposition],
    });

    const firstProposition = diff.propositions[0]!;

    expect(firstProposition.action).toBe('update');
    assert.ok(firstProposition.action === 'update');

    expect(firstProposition.propositionId).toBe(proposition.propositionId);
    expect(firstProposition.issue).toBe('AVIS_CONFORME_OU_FAVORABLE');
    expect(firstProposition.issueComment).toBe('an updated comment');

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
        sessionMeeting: ProcesVerbalSessionMeeting.from({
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

    it('should detect unknown proposition', () => {
      const { snapshot } = makeSnapshot({
        propositions: new Map([
          [
            'proposition-1',
            ProcesVerbalSnapshotProposition.from({
              hasManuallyEditedHtml: true,
              issue: { value: 'AVIS_CONFORME_OU_FAVORABLE', comment: null },
              note: { html: null, outdatedBy: null, status: 'GENERATED' },
              propositionId: 'proposition-1',
              membresDeportes: [],
              rapporteurs: [helpers.JOHN_DOE],
            }),
          ],
        ]),
      });

      const diff = snapshot.invalidate({
        id: 'or-1',
        type: 'OrdreDuJourPropositionsUpdated',
        payload: {
          propositions: [
            {
              issue: { value: 'AVIS_CONFORME_OU_FAVORABLE', comment: null },
              membresDeportes: [],
              propositionId: `proposition-1`,
              rapporteurs: [helpers.JOHN_DOE],
            },
            {
              issue: { value: 'AVIS_CONFORME_OU_FAVORABLE', comment: null },
              membresDeportes: [],
              propositionId: `proposition-2`,
              rapporteurs: [helpers.JOHN_DOE],
            },
          ],
        },
      });

      const propositionToCreate = diff.propositions.find((x) => x.action === 'create');
      expect(propositionToCreate?.propositionId).toBe('proposition-2');

      expect(diff).toMatchObject({ intro: 'NOOP', conclusion: 'NOOP', hasAny: true });
    });

    it('does nothing when the ordre du jour propositions are unchanged', () => {
      const { snapshot, proposition } = makeSnapshot();

      const diff = snapshot.invalidate({
        id: 'or-1',
        type: 'OrdreDuJourPropositionsUpdated',
        payload: {
          propositions: [
            {
              issue: proposition.issue,
              membresDeportes: proposition.membresDeportes,
              propositionId: proposition.propositionId,
              rapporteurs: proposition.rapporteurs,
            },
          ],
        },
      });

      expect(diff.hasAny).toBe(false);
    });

    it('flags an issue change on a generated proposition as update', () => {
      const { snapshot } = makeSnapshot();
      const diff = snapshot.invalidate({
        id: 'or-1',
        type: 'IssuePropositionsUpdated',
        payload: {
          propositions: [{ issue: { value: 'RETRAIT', comment: null }, propositionId: 'proposition-1' }],
        },
      });

      const propositionToUpdate = diff.propositions.find(
        (f): f is Extract<typeof f, { issue: unknown }> => f.action === 'update',
      );
      expect(propositionToUpdate?.issue).toBe('RETRAIT');
      expect(propositionToUpdate?.issueComment).toBeNull();

      expect(diff).toMatchObject({ intro: 'NOOP', conclusion: 'NOOP', hasAny: true });
    });

    it('keeps the other propositions of the procès-verbal when a single issue changes', () => {
      const { snapshot } = makeSnapshot({
        propositions: new Map(
          ['proposition-1', 'proposition-2'].map((propositionId) => [
            propositionId,
            ProcesVerbalSnapshotProposition.from({
              issue: { value: 'AVIS_CONFORME_OU_FAVORABLE', comment: null },
              propositionId,
              hasManuallyEditedHtml: false,
              note: { html: null, outdatedBy: null, status: 'GENERATED' },
              membresDeportes: [],
              rapporteurs: [helpers.JOHN_DOE],
            }),
          ]),
        ),
      });

      const diff = snapshot.invalidate({
        id: 'or-1',
        type: 'IssuePropositionsUpdated',
        payload: {
          propositions: [{ issue: { value: 'RETRAIT', comment: null }, propositionId: 'proposition-1' }],
        },
      });

      expect(diff.propositions.map((proposition) => proposition.action)).toEqual(['update']);
    });

    it('flags an issue change on a manually edited proposition as OUTDATED', () => {
      const { snapshot } = makeSnapshot({
        propositions: new Map([
          [
            'proposition-1',
            ProcesVerbalSnapshotProposition.from({
              propositionId: 'proposition-1',
              hasManuallyEditedHtml: true,
              note: { html: null, outdatedBy: null, status: 'GENERATED' },
              membresDeportes: [],
              rapporteurs: [helpers.JOHN_DOE],
              issue: { value: 'AVIS_CONFORME_OU_FAVORABLE', comment: null },
            }),
          ],
        ]),
      });

      const diff = snapshot.invalidate({
        id: 'or-1',
        type: 'IssuePropositionsUpdated',
        payload: {
          propositions: [{ issue: { value: 'RETRAIT', comment: null }, propositionId: 'proposition-1' }],
        },
      });

      const propositionToOutdate = diff.propositions.find(
        (proposition): proposition is Extract<typeof proposition, { issue: unknown }> =>
          proposition.action === 'outdate',
      );
      expect(propositionToOutdate?.issue).toBe('RETRAIT');
      expect(propositionToOutdate?.issueComment).toBeNull();

      expect(diff).toMatchObject({ intro: 'NOOP', conclusion: 'NOOP', hasAny: true });
    });

    it('should delete a proposition', () => {
      const { snapshot } = makeSnapshot();
      const diff = snapshot.invalidate({
        id: 'or-1',
        type: 'OrdreDuJourPropositionsUpdated',
        payload: {
          propositions: [
            {
              issue: { value: 'AVIS_CONFORME_OU_FAVORABLE', comment: null },
              membresDeportes: [],
              propositionId: 'proposition-2',
              rapporteurs: [],
            },
          ],
        },
      });

      expect(diff.propositions).toContainEqual({ action: 'delete', propositionId: 'proposition-1' });
    });

    it('follows the déport of the propositions it holds only', () => {
      const FORGET = { id: 'membre-forget', name: 'M. Paul FORGET' };
      const { snapshot } = makeSnapshot();

      const diff = snapshot.invalidate({
        id: 'or-1',
        type: 'PropositionsDeportsUpdated',
        payload: {
          propositions: [
            { membresDeportes: [FORGET], propositionId: 'proposition-1' },
            { membresDeportes: [FORGET], propositionId: 'proposition-2' },
          ],
        },
      });

      expect(diff.propositions).toEqual([
        {
          action: 'updateDeports',
          membresDeportes: [FORGET],
          note: 'follow',
          propositionId: 'proposition-1',
        },
      ]);
    });
  });
});

function makeSnapshot(props: Partial<PlainProcesVerbalSnapshot> = {}) {
  const proposition = {
    propositionId: 'proposition-1',
    hasManuallyEditedHtml: false,
    note: { html: null, outdatedBy: null, status: 'GENERATED' },
    issue: { value: 'AVIS_CONFORME_OU_FAVORABLE', comment: null },
    membresDeportes: [],
    rapporteurs: [helpers.JOHN_DOE],
  } as const satisfies PlainProcesVerbalSnapshotProposition;

  const snapshot = ProcesVerbalSnapshot.from(
    helpers.makeSnapshot({
      manuallyEditedPart: { conclusion: true, intro: true },
      propositions: new Map(
        [proposition].map((f) => [f.propositionId, ProcesVerbalSnapshotProposition.from(f)]),
      ),
      ...props,
    }),
  );

  const update: UpdateProcesVerbalCommand['procesVerbal'] = {
    hasRenunciation: snapshot.meta.hasRenunciation,
    membres: snapshot.meta.membres,
    ordreDuJour: snapshot.meta.ordreDuJour,
    presidentDeSeance: snapshot.meta.presidentDeSeance,
    propositions: [proposition],
    representantDsjId: snapshot.meta.representantDsjId,
    secretaireDeSeance: snapshot.meta.secretaireDeSeance,
    sessionMeeting: snapshot.meta.sessionMeeting,
  };

  return { proposition, snapshot, update };
}
