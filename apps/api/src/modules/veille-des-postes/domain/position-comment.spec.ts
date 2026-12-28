import {
  commentPreviewOf,
  PositionComment,
  PositionCommentErased,
  PositionCommentWritten,
  showsCommentIcon,
} from './position-comment';

describe('commentPreviewOf', () => {
  it('cuts a long comment for the tooltip', () => {
    expect(commentPreviewOf('a'.repeat(400))).toEqual({
      isCut: true,
      text: `${'a'.repeat(300)}…`,
    });
  });

  it('cuts between two characters rather than inside an emoji', () => {
    expect(commentPreviewOf(`${'a'.repeat(299)}👩‍⚖️ fin`)).toEqual({
      isCut: true,
      text: `${'a'.repeat(299)}👩‍⚖️…`,
    });
  });

  it('cuts a comment after its sixth line', () => {
    const sixLines = '1\n2\n3\n4\n5\n6';

    expect(commentPreviewOf(sixLines)).toEqual({ isCut: false, text: sixLines });
    expect(commentPreviewOf(`${sixLines}\n7`)).toEqual({ isCut: true, text: `${sixLines}…` });
  });

  it('keeps whole a comment of three hundred characters with an emoji longer than one code unit', () => {
    const comment = `${'a'.repeat(299)}👩‍⚖️`;

    expect(commentPreviewOf(comment)).toEqual({ isCut: false, text: comment });
  });

  it('leaves no preview without an icon to show it', () => {
    expect(commentPreviewOf('...')).toBeNull();
  });
});

describe('PositionComment', () => {
  it('erases a comment left with spaces only', () => {
    const comment = PositionComment.of({ juridictionId: 'TJ  GRASSE' });

    comment.write({ authorId: 'author', comment: '   ' });

    expect(comment.messages).toEqual([new PositionCommentErased({ juridictionId: 'TJ  GRASSE' })]);
  });

  it('writes the comment without its surrounding spaces', () => {
    const comment = PositionComment.of({ juridictionId: 'TJ  GRASSE' });

    comment.write({ authorId: 'author', comment: '  Souhaite partir en 2027 \n' });

    expect(comment.messages).toEqual([
      new PositionCommentWritten('author', 'Souhaite partir en 2027', { juridictionId: 'TJ  GRASSE' }),
    ]);
  });
});

describe('showsCommentIcon', () => {
  it.each([
    ['À voir avec la CA', true],
    ['2027', true],
    ['...', false],
    ['', false],
    [null, false],
  ])('tells whether %j shows the comment icon: %s', (comment, shown) => {
    expect(showsCommentIcon(comment)).toBe(shown);
  });
});
