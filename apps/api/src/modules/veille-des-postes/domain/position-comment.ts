import { currentPositionIdOf } from '../../shared/current-position';

import { type DeclaredVacancy, hasLapsed } from './position-vacancy';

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
 * the head of a court is commented on its court, which keeps the comment from one holder to the next and while
 * vacant. The holders of the Cour de cassation share their positions: each one is commented on their own
 */
export type CommentedPosition = { courtId: string } | { magistratId: string; positionId: number };

function hasLeftPosition(position: {
  magistrat: { currentPositionId: string | null; status: string };
  positionId: number;
}): boolean {
  const { currentPositionId, status } = position.magistrat;
  return status !== 'ACTIVE' || currentPositionIdOf(currentPositionId) !== position.positionId;
}

/**
 * the comment on a holder of the Cour de cassation goes when they leave the position, unless a vacancy declared on
 * them is kept: it then goes with the vacancy
 */
export function hasCommentLapsed(
  comment: {
    magistrat: { currentPositionId: string | null; status: string };
    magistratId: string;
    positionId: number;
  },
  vacancies: readonly DeclaredVacancy[],
): boolean {
  return (
    hasLeftPosition(comment) &&
    !vacancies.some(
      (vacancy) =>
        vacancy.magistratId === comment.magistratId &&
        vacancy.positionId === comment.positionId &&
        !hasLapsed(vacancy),
    )
  );
}

export class PositionCommentErased {
  constructor(readonly position: CommentedPosition) {}
}

export class PositionCommentWritten {
  constructor(
    readonly authorId: string,
    readonly comment: string,
    readonly position: CommentedPosition,
  ) {}
}

export type PositionCommentEvent = PositionCommentErased | PositionCommentWritten;

export class PositionComment {
  readonly #messages: PositionCommentEvent[] = [];

  private constructor(readonly position: CommentedPosition) {}

  get messages(): readonly PositionCommentEvent[] {
    return this.#messages;
  }

  static of(position: CommentedPosition): PositionComment {
    return new PositionComment(position);
  }

  write(command: { authorId: string; comment: string }): void {
    const comment = command.comment.trim();

    this.#messages.push(
      comment
        ? new PositionCommentWritten(command.authorId, comment, this.position)
        : new PositionCommentErased(this.position),
    );
  }
}
