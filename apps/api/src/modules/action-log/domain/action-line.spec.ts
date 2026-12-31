import { actorsOf, groupKeyOf } from './action-line';

describe('ActionLine', () => {
  describe('actors', () => {
    const impersonated = { id: 'sophie', impersonatorId: 'jean' };

    it('tells an action made in the place of a person as hers, made by the administrator', () => {
      expect(actorsOf('RAPPORT_STATUS_DEFINED', impersonated)).toEqual({
        impersonatorId: 'jean',
        userId: 'sophie',
      });
    });

    // the person did not end it: the administrator stopped acting in her place
    it('tells the end of a connection as a person as the action of the administrator', () => {
      expect(actorsOf('IMPERSONATION_ENDED', impersonated)).toEqual({ impersonatorId: null, userId: 'jean' });
    });
  });

  const comment = {
    action: 'SESSION_COMMENT_UPDATED',
    at: new Date('2026-03-12T07:00:00Z'),
    impersonatorId: null,
    target: { sessionId: 'session-1', type: 'SESSION' },
    userId: 'user-1',
  } as const;

  it('has no group for an action made once', () => {
    expect(groupKeyOf({ ...comment, action: 'SESSION_VALIDATED' })).toBeNull();
  });

  it('groups the saves of a day in Paris', () => {
    // 23:30 in Paris
    expect(groupKeyOf({ ...comment, at: new Date('2026-03-12T22:30:00Z') })).toBe(groupKeyOf(comment));
  });

  it('starts another group after midnight in Paris', () => {
    // 00:30 in Paris, the 13th
    expect(groupKeyOf({ ...comment, at: new Date('2026-03-12T23:30:00Z') })).not.toBe(groupKeyOf(comment));
  });

  it('keeps apart what an administrator saved in the place of the person', () => {
    expect(groupKeyOf({ ...comment, impersonatorId: 'admin-1' })).not.toBe(groupKeyOf(comment));
  });

  it('keeps apart the documents', () => {
    expect(
      groupKeyOf({
        ...comment,
        action: 'DOCUMENT_CONTENT_UPDATED',
        target: { documentId: 'ordreDuJour-1', sessionId: 'session-1', type: 'ORDRE_DU_JOUR' },
      }),
    ).not.toBe(
      groupKeyOf({
        ...comment,
        action: 'DOCUMENT_CONTENT_UPDATED',
        target: { documentId: 'ordreDuJour-2', sessionId: 'session-1', type: 'ORDRE_DU_JOUR' },
      }),
    );
  });
});
