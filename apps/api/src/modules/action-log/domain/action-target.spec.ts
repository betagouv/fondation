import { describeTarget, targetOfNominationFiles, targetOfRoute } from './action-target';

describe('ActionTarget', () => {
  describe('of a route', () => {
    it('is the nomination file named in the path', () => {
      expect(targetOfRoute({ nominationFileId: 'file-1', sessionId: 'session-1' })).toEqual({
        nominationFileId: 'file-1',
        sessionId: 'session-1',
        type: 'NOMINATION_FILE',
      });
    });

    it('is the session when the path names no nomination file', () => {
      expect(targetOfRoute({ sessionId: 'session-1' })).toEqual({ sessionId: 'session-1', type: 'SESSION' });
    });
  });

  describe('of several nomination files', () => {
    it('is the only nomination file concerned', () => {
      expect(
        targetOfNominationFiles({ nominationFileIds: ['file-1', 'file-1'], sessionId: 'session-1' }),
      ).toEqual({ nominationFileId: 'file-1', sessionId: 'session-1', type: 'NOMINATION_FILE' });
    });

    it('is their session when there are several of them', () => {
      expect(
        targetOfNominationFiles({ nominationFileIds: ['file-1', 'file-2'], sessionId: 'session-1' }),
      ).toEqual({
        sessionId: 'session-1',
        type: 'SESSION',
      });
    });
  });

  describe('description', () => {
    const session = { sessionId: 'session-1', type: 'SESSION' } as const;
    const nominationFile = {
      nominationFileId: 'file-1',
      sessionId: 'session-1',
      type: 'NOMINATION_FILE',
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

    // « dossier n° 12 (supprimée) » would read as a deleted nomination file
    it('tells that the session of a nomination file was deleted, without a link', () => {
      expect(
        describeTarget(nominationFile, {
          owner: { deleted: true, label: 'T 12/03/2026 (Transparence) · dossier n° 12' },
        }),
      ).toEqual({ label: 'T 12/03/2026 (Transparence) · dossier n° 12 (session supprimée)', page: null });
    });

    it('tells a target gone from the database', () => {
      expect(describeTarget(session, {})).toEqual({ label: 'Session supprimée', page: null });
    });

    describe('of an observation', () => {
      const observation = { ...nominationFile, observationId: 'observation-1', type: 'OBSERVATION' } as const;
      const owner = { deleted: false, label: 'T 12/03/2026 (Transparence) · dossier n° 12' };

      it('tells its observant and its nomination file, and links to the file', () => {
        expect(describeTarget(observation, { observant: 'DUPONT Jean', owner })).toEqual({
          label: 'Observation de DUPONT Jean · T 12/03/2026 (Transparence) · dossier n° 12',
          page: nominationFile,
        });
      });

      // a deleted observation is gone from the database with its observant
      it('tells a deleted observation by its nomination file', () => {
        expect(describeTarget(observation, { owner })).toEqual({
          label: 'Observation supprimée · T 12/03/2026 (Transparence) · dossier n° 12',
          page: nominationFile,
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

    // the content of a rapport is not the log's: its nomination file tells it
    it('tells a rapport by its nomination file, and links to it', () => {
      expect(
        describeTarget(
          { ...nominationFile, rapportId: 'rapport-1', type: 'RAPPORT' },
          { owner: { deleted: false, label: 'T 12/03/2026 (Transparence) · dossier n° 12' } },
        ),
      ).toEqual({ label: 'Rapport · T 12/03/2026 (Transparence) · dossier n° 12', page: nominationFile });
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
