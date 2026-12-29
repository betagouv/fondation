export const RapportStateEnum = {
  NEW: 'NEW',
  IN_PROGRESS: 'IN_PROGRESS',
  READY_TO_SUPPORT: 'READY_TO_SUPPORT',
  SUPPORTED: 'SUPPORTED',
} as const;
export type RapportStateEnum = (typeof RapportStateEnum)[keyof typeof RapportStateEnum];

export type RapportStateCounts = Record<RapportStateEnum, number>;

export function noRapportStates(): RapportStateCounts {
  return { IN_PROGRESS: 0, NEW: 0, READY_TO_SUPPORT: 0, SUPPORTED: 0 };
}
