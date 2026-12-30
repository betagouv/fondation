import { DocPropositionOutcomeEnum } from '../../shared/domain/doc-proposition-outcome';

/** what the notice puts in front of its reader, and only that: the rest it copies is never rendered */
export type NoticeDeRestitutionProposition = {
  name: string;
  number: number;
  outcome: DocPropositionOutcomeEnum;
  outcomeComment: string | null;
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
        proposition.outcome !== theirs.outcome ||
        proposition.outcomeComment !== theirs.outcomeComment ||
        proposition.targetedGrade !== theirs.targetedGrade ||
        proposition.targetedPoste !== theirs.targetedPoste
      ) {
        return true;
      }
    }

    return false;
  }
}
