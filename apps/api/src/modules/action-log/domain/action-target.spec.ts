import { describeTarget, targetOfPropositions, targetOfRoute } from './action-target';

describe('ActionTarget', () => {
  describe('of a route', () => {
    it('is the proposition named in the path', () => {
      expect(targetOfRoute({ propositionId: 'proposition-1', sessionId: 'session-1' })).toEqual({
        propositionId: 'proposition-1',
        sessionId: 'session-1',
        type: 'PROPOSITION',
      });
    });

    it('is the session when the path names no proposition', () => {
      expect(targetOfRoute({ sessionId: 'session-1' })).toEqual({ sessionId: 'session-1', type: 'SESSION' });
    });
  });

  describe('of several propositions', () => {
    it('is the only proposition concerned', () => {
      expect(
        targetOfPropositions({ propositionIds: ['proposition-1', 'proposition-1'], sessionId: 'session-1' }),
      ).toEqual({ propositionId: 'proposition-1', sessionId: 'session-1', type: 'PROPOSITION' });
    });

    it('is their session when there are several of them', () => {
      expect(
        targetOfPropositions({ propositionIds: ['proposition-1', 'proposition-2'], sessionId: 'session-1' }),
      ).toEqual({
        sessionId: 'session-1',
        type: 'SESSION',
      });
    });
  });

  describe('description', () => {
    const session = { sessionId: 'session-1', type: 'SESSION' } as const;
    const proposition = {
      propositionId: 'proposition-1',
      sessionId: 'session-1',
      type: 'PROPOSITION',
    } as const;
    const ordreDuJour = {
      documentId: 'ordreDuJour-1',
      sessionId: 'session-1',
      type: 'ORDRE_DU_JOUR',
    } as const;

    it('links to the target', () => {
      expect(
        describeTarget(session, { owner: { deleted: false, label: 'T 12/03/2026 (Transparence)' } }),
      ).toEqual({
        label: 'T 12/03/2026 (Transparence)',
        page: session,
      });
    });

    it('tells a deleted session, without a link', () => {
      expect(
        describeTarget(session, { owner: { deleted: true, label: 'T 12/03/2026 (Transparence)' } }),
      ).toEqual({
        label: 'T 12/03/2026 (Transparence) (supprimée)',
        page: null,
      });
    });

    // « dossier n° 12 (supprimée) » would read as a deleted proposition
    it('tells that the session of a proposition was deleted, without a link', () => {
      expect(
        describeTarget(proposition, {
          owner: { deleted: true, label: 'T 12/03/2026 (Transparence) · dossier n° 12' },
        }),
      ).toEqual({ label: 'T 12/03/2026 (Transparence) · dossier n° 12 (session supprimée)', page: null });
    });

    it('tells a target gone from the database', () => {
      expect(describeTarget(session, {})).toEqual({ label: 'Session supprimée', page: null });
    });

    describe('of an observation', () => {
      const observation = { ...proposition, observationId: 'observation-1', type: 'OBSERVATION' } as const;
      const owner = { deleted: false, label: 'T 12/03/2026 (Transparence) · dossier n° 12' };

      it('tells its observant and its proposition, and links to the proposition', () => {
        expect(describeTarget(observation, { observant: 'DUPONT Jean', owner })).toEqual({
          label: 'Observation de DUPONT Jean · T 12/03/2026 (Transparence) · dossier n° 12',
          page: proposition,
        });
      });

      // a deleted observation is gone from the database with its observant
      it('tells a deleted observation by its proposition', () => {
        expect(describeTarget(observation, { owner })).toEqual({
          label: 'Observation supprimée · T 12/03/2026 (Transparence) · dossier n° 12',
          page: proposition,
        });
      });
    });

    it('tells a document with its session', () => {
      expect(
        describeTarget(ordreDuJour, {
          document: 'Ordre du jour · séance du 02/04/2026',
          owner: { deleted: false, label: 'T 12/03/2026 (Transparence)' },
        }),
      ).toEqual({
        label: 'Ordre du jour · séance du 02/04/2026 · T 12/03/2026 (Transparence)',
        page: ordreDuJour,
      });
    });

    it('tells a deleted document, without a link', () => {
      expect(
        describeTarget(ordreDuJour, { owner: { deleted: false, label: 'T 12/03/2026 (Transparence)' } }),
      ).toEqual({
        label: 'Ordre du jour supprimé · T 12/03/2026 (Transparence)',
        page: null,
      });
    });

    it('tells the document of a deleted session, without a link', () => {
      expect(
        describeTarget(ordreDuJour, {
          document: 'Ordre du jour · séance du 02/04/2026',
          owner: { deleted: true, label: 'T 12/03/2026 (Transparence)' },
        }),
      ).toEqual({
        label: 'Ordre du jour · séance du 02/04/2026 · T 12/03/2026 (Transparence) (supprimée)',
        page: null,
      });
    });

    it('tells a deleted notice, which has no session', () => {
      expect(describeTarget({ documentId: 'notice-1', type: 'NOTICE_DE_RESTITUTION' }, {})).toEqual({
        label: 'Notice de restitution supprimée',
        page: null,
      });
    });

    it('tells an account by the name of its holder, and links to it', () => {
      const account = { type: 'USER', userId: 'sophie' } as const;

      expect(describeTarget(account, { account: 'Sophie SIÈGE' })).toEqual({
        label: 'Compte de Sophie SIÈGE',
        page: account,
      });
    });

    // the content of a rapport is not the log's: its proposition tells it
    it('tells a rapport by its proposition, and links to it', () => {
      expect(
        describeTarget(
          { ...proposition, rapportId: 'rapport-1', type: 'RAPPORT' },
          { owner: { deleted: false, label: 'T 12/03/2026 (Transparence) · dossier n° 12' } },
        ),
      ).toEqual({ label: 'Rapport · T 12/03/2026 (Transparence) · dossier n° 12', page: proposition });
    });

    describe('of an appel à candidatures', () => {
      const appel = { appelId: 'appel-1', type: 'APPEL_A_CANDIDATURES' } as const;

      it('tells its label and links to it', () => {
        const label = 'Appel à candidatures général créé le 09/12/2026 à 15:32';

        expect(describeTarget(appel, { appel: { deleted: false, label } })).toEqual({ label, page: appel });
      });

      it('tells a deleted appel without a link', () => {
        const label = 'Appel à candidatures créé le 09/12/2026 à 15:32 (supprimé)';

        expect(describeTarget(appel, { appel: { deleted: true, label } })).toEqual({ label, page: null });
      });
    });
  });
});
