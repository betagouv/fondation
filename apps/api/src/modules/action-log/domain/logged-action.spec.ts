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
    expect(filteredActions({ actions: [], kinds: ['VALIDATION'] })).toEqual([
      'SESSION_VALIDATED',
      'AFFECTATIONS_PUBLISHED',
      'SESSION_ARCHIVED',
    ]);
  });

  it('keeps the actions chosen that are of the kind chosen', () => {
    expect(
      filteredActions({ actions: ['SESSION_DELETED', 'SESSION_ARCHIVED'], kinds: ['VALIDATION'] }),
    ).toEqual(['SESSION_ARCHIVED']);
  });
});
