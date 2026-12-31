import z from 'zod';

import type { Prisma } from '../../../../generated/prisma/client';
import type { CurrentNames, NamedMembre } from '../domain/named-membre';

const NAMED_MEMBRES = z.array(z.object({ id: z.string().nullable(), name: z.string() }));

export function parseNamedMembres(json: Prisma.JsonValue): NamedMembre[] {
  return NAMED_MEMBRES.parse(json);
}

export function currentNamesOf(
  propositions: readonly {
    membresDeportes: readonly { fullTitledName: string; id: string }[];
    rapporteurs: readonly { fullTitledName: string; id: string }[];
  }[],
): CurrentNames {
  const namesOf = (membres: readonly { fullTitledName: string; id: string }[]) =>
    membres.map(({ fullTitledName, id }) => [id, fullTitledName] as const);

  return {
    membresDeportes: new Map(propositions.flatMap(({ membresDeportes }) => namesOf(membresDeportes))),
    rapporteurs: new Map(propositions.flatMap(({ rapporteurs }) => namesOf(rapporteurs))),
  };
}

export function namedMembresOf(membres: readonly { fullTitledName: string; id: string }[]): NamedMembre[] {
  return membres.map(({ fullTitledName, id }) => ({ id, name: fullTitledName }));
}
