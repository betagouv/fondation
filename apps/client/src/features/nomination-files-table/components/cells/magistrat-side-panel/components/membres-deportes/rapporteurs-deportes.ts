import type { SessionNominationFile } from '@queries/nomination-sessions.queries';

export type MembrePropositions = {
  files: readonly SessionNominationFile[];
  membre: SessionNominationFile['rapporteurs'][number];
};

export function propositionLabel({ content }: SessionNominationFile): string {
  return content.posteCible ? `${content.nomMagistrat} (${content.posteCible})` : content.nomMagistrat;
}

export function isNonDeportableOn(file: SessionNominationFile, membreId: string): boolean {
  return file.nonDeportableMembres.some(({ id }) => id === membreId);
}

export type NonAffectableReason = SessionNominationFile['nonAffectableMembres'][number]['reason'];

export function nonAffectableReasonOn(
  file: SessionNominationFile,
  membreId: string,
): NonAffectableReason | undefined {
  return file.nonAffectableMembres.find(({ id }) => id === membreId)?.reason;
}

export function isNonAffectableOn(file: SessionNominationFile, membreId: string): boolean {
  return !!nonAffectableReasonOn(file, membreId);
}

/**
 * the added membres the API refuses, with the files concerned, by isNonDeportableOn or isNonAffectableOn;
 * a non-deportable rapporteur may be a published one, missing from the file rapporteurs
 */
export function blockedMembres(
  files: readonly SessionNominationFile[],
  addedMembreIds: readonly string[],
  membres: readonly MembrePropositions['membre'][],
  isBlockedOn: (file: SessionNominationFile, membreId: string) => boolean,
): MembrePropositions[] {
  return addedMembreIds.flatMap((membreId) => {
    const blocked = files.filter((file) => isBlockedOn(file, membreId));
    const membre = membres.find(({ id }) => id === membreId);

    return membre && blocked.length > 0 ? [{ files: blocked, membre }] : [];
  });
}
