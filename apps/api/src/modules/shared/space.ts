import { isSecretariat, type RoleEnum } from './role.enum';

/** the part of the application a reader works in, which the help and the news are written for */
export const SPACES = ['MEMBRE', 'SECRETARIAT_GENERAL'] as const;
export type Space = (typeof SPACES)[number];

/**
 * the space of the secretariat describes its own tools: a member only reads the member space.
 * An admin reads through the rule of the secretariat, the admin right only existing within it
 */
export function canReadSpace(space: Space, reader: { role: RoleEnum }): boolean {
  return space === 'MEMBRE' || isSecretariat(reader.role);
}

export function spaceOf(reader: { role: RoleEnum }): Space {
  return isSecretariat(reader.role) ? 'SECRETARIAT_GENERAL' : 'MEMBRE';
}
