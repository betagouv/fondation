export const RapportStateEnum = {
  NOUVEAU: 'NOUVEAU',
  EN_COURS: 'EN_COURS',
  PRET_A_SOUTENIR: 'PRET_A_SOUTENIR',
  SOUTENU: 'SOUTENU',
} as const;
export type RapportStateEnum = (typeof RapportStateEnum)[keyof typeof RapportStateEnum];

export type RapportStateCounts = Record<RapportStateEnum, number>;

export function noRapportStates(): RapportStateCounts {
  return { EN_COURS: 0, NOUVEAU: 0, PRET_A_SOUTENIR: 0, SOUTENU: 0 };
}
