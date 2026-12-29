export const NominationFileLockEnum = {
  ARCHIVED_SESSION: 'ARCHIVED_SESSION',
  RESTITUE: 'RESTITUE',
} as const;
export type NominationFileLockEnum = (typeof NominationFileLockEnum)[keyof typeof NominationFileLockEnum];
