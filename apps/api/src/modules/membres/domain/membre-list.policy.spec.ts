import { canListDeactivatedMembres } from './membre-list.policy';

describe('canListDeactivatedMembres', () => {
  it('lets an admin list the deactivated membres', () => {
    expect(canListDeactivatedMembres({ isAdmin: true })).toBe(true);
  });

  it('keeps them from a user who is no admin', () => {
    expect(canListDeactivatedMembres({ isAdmin: false })).toBe(false);
  });
});
