export const GradeEnum = {
  G1: 'G1',
  G2: 'G2',
  G3: 'G3',
  G3SUP: 'G3sup',
  HH: 'HH',
  I: 'I',
  II: 'II',
  MH: 'MH',
} as const;
export type GradeEnum = (typeof GradeEnum)[keyof typeof GradeEnum];
