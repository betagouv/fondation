import type { SessionNominationFile } from '@queries/nomination-sessions.queries';

export type MemberPropositions = {
  files: readonly SessionNominationFile[];
  member: SessionNominationFile['reporters'][number];
};

export function propositionLabel({ content }: SessionNominationFile): string {
  return content.posteCible ? `${content.nomMagistrat} (${content.posteCible})` : content.nomMagistrat;
}

export function isNonDeportableOn(file: SessionNominationFile, memberId: string): boolean {
  return file.nonDeportableMembers.some(({ id }) => id === memberId);
}

export type NonAffectableReason = SessionNominationFile['nonAffectableMembers'][number]['reason'];

export function nonAffectableReasonOn(
  file: SessionNominationFile,
  memberId: string,
): NonAffectableReason | undefined {
  return file.nonAffectableMembers.find(({ id }) => id === memberId)?.reason;
}

export function isNonAffectableOn(file: SessionNominationFile, memberId: string): boolean {
  return !!nonAffectableReasonOn(file, memberId);
}

/**
 * the added members the API refuses, with the files concerned, by isNonDeportableOn or isNonAffectableOn;
 * a non-deportable reporter may be a published one, missing from the file reporters
 */
export function blockedMembers(
  files: readonly SessionNominationFile[],
  addedMemberIds: readonly string[],
  members: readonly MemberPropositions['member'][],
  isBlockedOn: (file: SessionNominationFile, memberId: string) => boolean,
): MemberPropositions[] {
  return addedMemberIds.flatMap((memberId) => {
    const blocked = files.filter((file) => isBlockedOn(file, memberId));
    const member = members.find(({ id }) => id === memberId);

    return member && blocked.length > 0 ? [{ files: blocked, member }] : [];
  });
}
