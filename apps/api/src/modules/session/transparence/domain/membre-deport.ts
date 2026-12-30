export const NON_DEPORTABLE_REASONS = ['RAPPORTEUR'] as const;

export type NonDeportableReasonEnum = (typeof NON_DEPORTABLE_REASONS)[number];

export type NonDeportableMembre = { id: string; reason: NonDeportableReasonEnum };

export type PropositionRapporteurs = { latestIds: ReadonlySet<string>; publishedIds: ReadonlySet<string> };

export const NON_AFFECTABLE_REASONS = ['DEPORTE', 'EXCLUDED_MAGISTRAT'] as const;

export type NonAffectableReasonEnum = (typeof NON_AFFECTABLE_REASONS)[number];

export type NonAffectableMembre = { id: string; reason: NonAffectableReasonEnum };

export const RAPPORTEUR_WARNING_REASONS = ['EXCLUDED_MAGISTRAT'] as const;

export type RapporteurWarningReasonEnum = (typeof RAPPORTEUR_WARNING_REASONS)[number];

export type RapporteurWarning = { id: string; reason: RapporteurWarningReasonEnum };

type PropositionAffectability = {
  /** the rapporteurs of the latest version */
  assignedIds: ReadonlySet<string>;
  deporteIds: ReadonlySet<string>;
  magistratExcludedIds: ReadonlySet<string>;
};

/**
 * the mirror of nonDeportableMembres: a membre déporté on a proposition, or who excluded its proposed
 * magistrat, never becomes its rapporteur; a déport says more, so it wins when both apply. A rapporteur
 * in place keeps the proposition when they exclude its magistrat afterwards, until the secretariat removes
 * them, but nobody keeps a proposition they are déporté on
 */
export function nonAffectableMembres(proposition: PropositionAffectability): NonAffectableMembre[] {
  return [
    ...[...proposition.deporteIds].map((id) => ({ id, reason: 'DEPORTE' as const })),
    ...[
      ...proposition.magistratExcludedIds
        .difference(proposition.deporteIds)
        .difference(proposition.assignedIds),
    ].map((id) => ({
      id,
      reason: 'EXCLUDED_MAGISTRAT' as const,
    })),
  ];
}

/** the rapporteurs in place the secretariat is warned about, who keep the proposition until removed */
export function rapporteurWarnings(
  proposition: Omit<PropositionAffectability, 'deporteIds'>,
): RapporteurWarning[] {
  return [...proposition.magistratExcludedIds.intersection(proposition.assignedIds)].map((id) => ({
    id,
    reason: 'EXCLUDED_MAGISTRAT',
  }));
}

/** the rapporteurs an affectation names that the proposition refuses */
export function refusedRapporteurs(
  proposition: PropositionAffectability & { rapporteurIds: readonly string[] },
): NonAffectableMembre[] {
  const rapporteurIds = new Set(proposition.rapporteurIds);
  return nonAffectableMembres(proposition).filter(({ id }) => rapporteurIds.has(id));
}

/**
 * a published rapporteur keeps their rapport until a version without them is published,
 * and a rapporteur of the latest version becomes one once it is
 */
export function nonDeportableMembres(rapporteurs: PropositionRapporteurs): NonDeportableMembre[] {
  return [...rapporteurs.publishedIds.union(rapporteurs.latestIds)].map((id) => ({
    id,
    reason: 'RAPPORTEUR',
  }));
}
