import type { SessionProposition } from '@queries/nomination-sessions.queries';

export type MembrePropositions = {
  membre: SessionProposition['rapporteurs'][number];
  propositions: readonly SessionProposition[];
};

export function propositionLabel({ content }: SessionProposition): string {
  return content.posteCible ? `${content.nomMagistrat} (${content.posteCible})` : content.nomMagistrat;
}

export function isNonDeportableOn(proposition: SessionProposition, membreId: string): boolean {
  return proposition.nonDeportableMembres.some(({ id }) => id === membreId);
}

export type NonAffectableReason = SessionProposition['nonAffectableMembres'][number]['reason'];

export function nonAffectableReasonOn(
  proposition: SessionProposition,
  membreId: string,
): NonAffectableReason | undefined {
  return proposition.nonAffectableMembres.find(({ id }) => id === membreId)?.reason;
}

export function isNonAffectableOn(proposition: SessionProposition, membreId: string): boolean {
  return !!nonAffectableReasonOn(proposition, membreId);
}

/**
 * the added membres the API refuses, with the propositions concerned, by isNonDeportableOn or isNonAffectableOn;
 * a non-deportable rapporteur may be a published one, missing from the proposition rapporteurs
 */
export function blockedMembres(
  propositions: readonly SessionProposition[],
  addedMembreIds: readonly string[],
  membres: readonly MembrePropositions['membre'][],
  isBlockedOn: (proposition: SessionProposition, membreId: string) => boolean,
): MembrePropositions[] {
  return addedMembreIds.flatMap((membreId) => {
    const blocked = propositions.filter((proposition) => isBlockedOn(proposition, membreId));
    const membre = membres.find(({ id }) => id === membreId);

    return membre && blocked.length > 0 ? [{ membre, propositions: blocked }] : [];
  });
}
