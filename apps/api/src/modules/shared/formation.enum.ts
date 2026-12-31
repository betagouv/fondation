// oxlint-disable-next-line sort-keys -- an incomplete import tells the siège first
export const FormationEnum = { SIEGE: 'SIEGE', PARQUET: 'PARQUET' } as const;
export type FormationEnum = (typeof FormationEnum)[keyof typeof FormationEnum];
