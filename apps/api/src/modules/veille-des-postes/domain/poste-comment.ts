/** the most a tooltip shows: the side panel gives the whole comment */
const PREVIEW_LENGTH = 300;
const PREVIEW_LINES = 6;

export type CommentPreview = { isCut: boolean; text: string };

export function showsCommentIcon(comment: string | null): boolean {
  return comment !== null && /[\p{L}\p{N}]/u.test(comment);
}

/** the comment the icon of the tables shows on hover: null when it shows no icon */
export function commentPreviewOf(comment: string | null): CommentPreview | null {
  if (comment === null || !showsCommentIcon(comment)) return null;

  const firstLines = comment.split('\n').slice(0, PREVIEW_LINES).join('\n');
  const text = firstCharactersOf(firstLines);

  return text === comment ? { isCut: false, text } : { isCut: true, text: `${text.trimEnd()}…` };
}

function firstCharactersOf(text: string): string {
  // a text never holds more characters than code units: a short one needs no segmenting
  if (text.length <= PREVIEW_LENGTH) return text;

  // cut by what reads as one character: a slice could split an emoji in two. Read up to the first one left out
  let preview = '';
  let count = 0;
  for (const { segment } of new Intl.Segmenter('fr', { granularity: 'grapheme' }).segment(text)) {
    if (count === PREVIEW_LENGTH) return preview;

    preview += segment;
    count += 1;
  }

  return text;
}

/**
 * the head of a juridiction is commented on its juridiction, which keeps the comment from one magistrat to the next and while
 * vacant. The magistrats of the Cour de cassation share their postes: each one is commented on their own
 */
export type CommentedPoste = { juridictionId: string } | { magistratId: string; posteId: number };

export class PosteCommentErased {
  constructor(readonly poste: CommentedPoste) {}
}

export class PosteCommentWritten {
  constructor(
    readonly authorId: string,
    readonly comment: string,
    readonly poste: CommentedPoste,
  ) {}
}

export type PosteCommentEvent = PosteCommentErased | PosteCommentWritten;

export class PosteComment {
  readonly #messages: PosteCommentEvent[] = [];

  private constructor(readonly poste: CommentedPoste) {}

  get messages(): readonly PosteCommentEvent[] {
    return this.#messages;
  }

  static of(poste: CommentedPoste): PosteComment {
    return new PosteComment(poste);
  }

  write(command: { authorId: string; comment: string }): void {
    const comment = command.comment.trim();

    this.#messages.push(
      comment
        ? new PosteCommentWritten(command.authorId, comment, this.poste)
        : new PosteCommentErased(this.poste),
    );
  }
}
