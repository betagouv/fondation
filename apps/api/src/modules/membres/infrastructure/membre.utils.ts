import { z } from 'zod';

import { MEMBRE_ROLES } from '../../shared/role.enum';

export type MembreRole = (typeof MEMBRE_ROLES)[number];

export function isMembre<T extends { role: string }>(user: T): user is T & { role: MembreRole } {
  return MEMBRE_ROLES.includes(user.role as any);
}

export const MEMBRE_FORMATIONS = ['COMMUN', 'PARQUET', 'SIEGE'] as const;
export type MembreFormation = (typeof MEMBRE_FORMATIONS)[number];

const MEMBRE_FORMATION_BY_ROLE = {
  MEMBRE_COMMUN: { id: 'COMMUN', label: 'Commun' },
  MEMBRE_DU_PARQUET: { id: 'PARQUET', label: 'Parquet' },
  MEMBRE_DU_SIEGE: { id: 'SIEGE', label: 'Siège' },
} as const satisfies Record<MembreRole, { id: MembreFormation; label: string }>;

export const MembreFormationSchema = z.object({ id: z.enum(MEMBRE_FORMATIONS), label: z.string() });

export const ExcludedJuridictionsSchema = z.array(z.object({ id: z.string(), label: z.string().nullable() }));

export function membreFormationOf(role: MembreRole): z.infer<typeof MembreFormationSchema> {
  return MEMBRE_FORMATION_BY_ROLE[role];
}

export function membreRolesOf(formations: readonly MembreFormation[]): MembreRole[] {
  return MEMBRE_ROLES.filter(
    (role) => formations.length === 0 || formations.includes(MEMBRE_FORMATION_BY_ROLE[role].id),
  );
}
