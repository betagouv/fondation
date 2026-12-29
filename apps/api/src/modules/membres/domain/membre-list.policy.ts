export function canListDeactivatedMembres(user: { isAdmin: boolean }): boolean {
  return user.isAdmin;
}
