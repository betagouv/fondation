import type { DetailedSessionDto } from '@api/types';

export type TypeDeSaisineEnum = NonNullable<DetailedSessionDto['typeDeSaisine']>;

export const TypeDeSaisineEnum = {
  TRANSPARENCE_GDS: 'TRANSPARENCE_GDS',
} as const satisfies Record<TypeDeSaisineEnum, TypeDeSaisineEnum>;
