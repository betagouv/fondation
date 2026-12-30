import { DocIssuePropositionEnum } from '../../shared/domain/doc-issue-proposition';

/** what the notice puts in front of its reader, and only that: the rest it copies is never rendered */
export type NoticeDeRestitutionProposition = {
  issue: DocIssuePropositionEnum;
  issueComment: string | null;
  name: string;
  number: number;
  propositionId: string;
  targetedGrade: string;
  targetedPoste: string | null;
};

export class NoticeDeRestitutionContent {
  private constructor(private readonly propositions: ReadonlyMap<string, NoticeDeRestitutionProposition>) {}

  static from(propositions: readonly NoticeDeRestitutionProposition[]): NoticeDeRestitutionContent {
    return new NoticeDeRestitutionContent(
      new Map(propositions.map((proposition) => [proposition.propositionId, proposition])),
    );
  }

  differsFrom(other: NoticeDeRestitutionContent): boolean {
    if (this.propositions.size !== other.propositions.size) return true;

    for (const [propositionId, proposition] of this.propositions) {
      const theirs = other.propositions.get(propositionId);
      if (!theirs) return true;

      if (
        proposition.name !== theirs.name ||
        proposition.number !== theirs.number ||
        proposition.issue !== theirs.issue ||
        proposition.issueComment !== theirs.issueComment ||
        proposition.targetedGrade !== theirs.targetedGrade ||
        proposition.targetedPoste !== theirs.targetedPoste
      ) {
        return true;
      }
    }

    return false;
  }
}
