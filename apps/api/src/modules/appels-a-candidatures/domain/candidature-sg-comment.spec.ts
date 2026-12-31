import { describe, expect, it } from 'vitest';

import {
  CandidatureSgComment,
  CandidatureSgCommentErased,
  CandidatureSgCommentWritten,
} from './candidature-sg-comment';

describe('CandidatureSgComment', () => {
  it('writes the comment without its surrounding spaces', () => {
    const comment = CandidatureSgComment.of('candidature');

    comment.write({ authorId: 'author', comment: '  Dossier à compléter \n' });

    expect(comment.messages).toEqual([
      new CandidatureSgCommentWritten('author', 'candidature', 'Dossier à compléter'),
    ]);
  });

  it('erases a comment left with spaces only', () => {
    const comment = CandidatureSgComment.of('candidature');

    comment.write({ authorId: 'author', comment: '   ' });

    expect(comment.messages).toEqual([new CandidatureSgCommentErased('candidature')]);
  });
});
