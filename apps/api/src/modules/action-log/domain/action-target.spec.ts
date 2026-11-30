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

    it('links to the target', () => {
      expect(describeTarget(session, { deleted: false, label: 'T 12/03/2026 (Transparence)' })).toEqual({
        label: 'T 12/03/2026 (Transparence)',
        page: session,
      });
    });

    it('tells a deleted session, without a link', () => {
      expect(describeTarget(session, { deleted: true, label: 'T 12/03/2026 (Transparence)' })).toEqual({
        label: 'T 12/03/2026 (Transparence) (supprimée)',
        page: null,
      });
    });

    // « dossier n° 12 (supprimée) » would read as a deleted nomination file
    it('tells that the session of a nomination file was deleted, without a link', () => {
      expect(
        describeTarget(
          { nominationFileId: 'file-1', sessionId: 'session-1', type: 'NOMINATION_FILE' },
          { deleted: true, label: 'T 12/03/2026 (Transparence) · dossier n° 12' },
        ),
      ).toEqual({ label: 'T 12/03/2026 (Transparence) · dossier n° 12 (session supprimée)', page: null });
    });

    it('tells a target gone from the database', () => {
      expect(describeTarget(session, undefined)).toEqual({ label: 'Session supprimée', page: null });
    });
  });
});
