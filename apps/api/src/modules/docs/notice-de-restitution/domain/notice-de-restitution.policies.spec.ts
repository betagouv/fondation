import {
  canEditNoticeDeRestitution,
  canRestituerNoticeDeRestitution,
} from './notice-de-restitution.policies';

describe('canEditNoticeDeRestitution', () => {
  it('should let a notice be edited until it is restituée', () => {
    expect(canEditNoticeDeRestitution({ hasRestitution: false })).toBe(true);
    expect(canEditNoticeDeRestitution({ hasRestitution: true })).toBe(false);
  });
});

describe('canRestituerNoticeDeRestitution', () => {
  it('should let a validated notice be restituée once', () => {
    expect(canRestituerNoticeDeRestitution({ hasRestitution: false, isValidated: true })).toBe(true);
    expect(canRestituerNoticeDeRestitution({ hasRestitution: true, isValidated: true })).toBe(false);
  });

  it('should keep a draft notice from being restituée', () => {
    expect(canRestituerNoticeDeRestitution({ hasRestitution: false, isValidated: false })).toBe(false);
  });
});
