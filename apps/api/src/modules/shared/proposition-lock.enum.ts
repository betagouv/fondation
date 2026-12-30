export const PropositionLockEnum = {
  ARCHIVED_SESSION: 'ARCHIVED_SESSION',
  RESTITUE: 'RESTITUE',
} as const;
export type PropositionLockEnum = (typeof PropositionLockEnum)[keyof typeof PropositionLockEnum];
