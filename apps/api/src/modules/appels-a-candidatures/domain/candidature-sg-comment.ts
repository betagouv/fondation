export const CANDIDATURE_SG_COMMENT_MAX_LENGTH = 500;

export class CandidatureSgCommentErased {
  constructor(readonly candidatureId: string) {}
}

export class CandidatureSgCommentWritten {
  constructor(
    readonly authorId: string,
    readonly candidatureId: string,
    readonly comment: string,
  ) {}
}

export type CandidatureSgCommentEvent = CandidatureSgCommentErased | CandidatureSgCommentWritten;

export class CandidatureSgComment {
  readonly #messages: CandidatureSgCommentEvent[] = [];

  private constructor(readonly candidatureId: string) {}

  get messages(): readonly CandidatureSgCommentEvent[] {
    return this.#messages;
  }

  static of(candidatureId: string): CandidatureSgComment {
    return new CandidatureSgComment(candidatureId);
  }

  write(command: { authorId: string; comment: string }): void {
    const comment = command.comment.trim();

    this.#messages.push(
      comment
        ? new CandidatureSgCommentWritten(command.authorId, this.candidatureId, comment)
        : new CandidatureSgCommentErased(this.candidatureId),
    );
  }
}
