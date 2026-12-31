import type { PaginatedPropositions } from '@api/types';

export type GradeEnum = PaginatedPropositions['items'][number]['content']['gradeCible'];

export const GradeEnum = {
  G1: 'G1',
  G2: 'G2',
  G3: 'G3',
  G3sup: 'G3sup',
  HH: 'HH',
  I: 'I',
  II: 'II',
  MH: 'MH',
} as const satisfies Record<GradeEnum, GradeEnum>;
