export const GenderEnum = {
  FEMALE: 'FEMALE',
  MALE: 'MALE',
} as const;
export type GenderEnum = (typeof GenderEnum)[keyof typeof GenderEnum];
