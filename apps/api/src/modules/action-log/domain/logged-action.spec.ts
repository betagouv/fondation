import { filteredActions } from './logged-action';

describe('LoggedAction', () => {
  it('keeps every action when nothing narrows them', () => {
    expect(filteredActions({ actions: [], kinds: [] })).toBeUndefined();
  });

  it('keeps the actions chosen when no kind is chosen', () => {
    expect(filteredActions({ actions: ['SESSION_ARCHIVED', 'SESSION_DELETED'], kinds: [] })).toEqual([
      'SESSION_DELETED',
      'SESSION_ARCHIVED',
    ]);
  });

  it('keeps the actions of a kind', () => {
    expect(filteredActions({ actions: [], kinds: ['DELETION'] })).toEqual([
      'SESSION_DELETED',
      'OBSERVATION_DELETED',
      'DOCUMENT_DELETED',
      'CALL_FOR_APPLICATIONS_DELETED',
      'CALL_FOR_APPLICATIONS_ATTACHMENT_REMOVED',
      'CALL_FOR_APPLICATIONS_DOCUMENT_SIGNATURE_REMOVED',
      'CALL_FOR_APPLICATIONS_DOCUMENT_DELETED',
    ]);
  });

  it('keeps the actions chosen that are of the kind chosen', () => {
    expect(
      filteredActions({ actions: ['SESSION_DELETED', 'SESSION_ARCHIVED'], kinds: ['VALIDATION'] }),
    ).toEqual(['SESSION_ARCHIVED']);
  });
});
