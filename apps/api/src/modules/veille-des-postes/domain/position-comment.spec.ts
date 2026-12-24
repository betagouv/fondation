import { DateOnly } from '../../../utils/date-only';

import {
  commentPreviewOf,
  hasCommentLapsed,
  PositionComment,
  PositionCommentErased,
  PositionCommentWritten,
  showsCommentIcon,
} from './position-comment';
import type { DeclaredVacancy } from './position-vacancy';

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

describe('hasCommentLapsed', () => {
  const ofCounsellor: DeclaredVacancy = {
    activeHeadIds: ['first president'],
    courtId: 'CC  PARIS',
    magistratId: 'counsellor',
    positionId: 7,
    startDate: new DateOnly(2027, 3, 1),
    watched: 'COUNSELLOR',
  };
  const commentOn = (magistrat: { currentPositionId: string | null; status: string }) => ({
    magistrat,
    magistratId: 'counsellor',
    positionId: 7,
  });
  const moved = { currentPositionId: '8', status: 'ACTIVE' };

  it.each([
    [{ currentPositionId: '7', status: 'INACTIVE' }, true],
    [moved, true],
    [{ currentPositionId: '7', status: 'ACTIVE' }, false],
    [{ currentPositionId: '007', status: 'ACTIVE' }, false],
    [{ currentPositionId: ' 7', status: 'ACTIVE' }, false],
    [{ currentPositionId: null, status: 'ACTIVE' }, true],
    [{ currentPositionId: '', status: 'ACTIVE' }, true],
  ])(
    'goes without a declared vacancy once the magistrat %j has left the position 7: %s',
    (magistrat, lapsed) => {
      expect(hasCommentLapsed(commentOn(magistrat), [])).toBe(lapsed);
    },
  );

  it('stays with the declared vacancy of a magistrat who left', () => {
    expect(hasCommentLapsed(commentOn(moved), [ofCounsellor])).toBe(false);
  });

  it.each<[string, DeclaredVacancy]>([
    ['has lapsed', { ...ofCounsellor, watched: null }],
    ['is on another position', { ...ofCounsellor, positionId: 8 }],
    ['is on another magistrat', { ...ofCounsellor, magistratId: 'another' }],
  ])('goes with a magistrat who left when the declared vacancy %s', (_, vacancy) => {
    expect(hasCommentLapsed(commentOn(moved), [vacancy])).toBe(true);
  });
});

describe('PositionComment', () => {
  it('erases a comment left with spaces only', () => {
    const comment = PositionComment.of({ courtId: 'TJ  GRASSE' });

    comment.write({ authorId: 'author', comment: '   ' });

    expect(comment.messages).toEqual([new PositionCommentErased({ courtId: 'TJ  GRASSE' })]);
  });

  it('writes the comment without its surrounding spaces', () => {
    const comment = PositionComment.of({ courtId: 'TJ  GRASSE' });

    comment.write({ authorId: 'author', comment: '  Souhaite partir en 2027 \n' });

    expect(comment.messages).toEqual([
      new PositionCommentWritten('author', 'Souhaite partir en 2027', { courtId: 'TJ  GRASSE' }),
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
