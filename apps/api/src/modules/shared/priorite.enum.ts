export const PrioriteEnum = {
  ETOILE: 'ETOILE',
  OUTRE_MER: 'OUTRE_MER',
  PROFILE: 'PROFILE',
} as const;
export type PrioriteEnum = (typeof PrioriteEnum)[keyof typeof PrioriteEnum];
