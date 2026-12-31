import { DateOnly } from '../../../utils/date-only';

import {
  commentPreviewOf,
  hasCommentLapsed,
  PosteComment,
  PosteCommentErased,
  PosteCommentWritten,
  showsCommentIcon,
} from './poste-comment';
import type { DeclaredVacance } from './vacance-poste';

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
  const ofConseiller: DeclaredVacance = {
    activeHeadIds: ['premier président'],
    juridictionId: 'CC  PARIS',
    magistratId: 'conseiller',
    posteId: 7,
    startDate: new DateOnly(2027, 3, 1),
    watched: 'CONSEILLER',
  };
  const commentOn = (magistrat: { currentPosteId: string | null; status: string }) => ({
    magistrat,
    magistratId: 'conseiller',
    posteId: 7,
  });
  const moved = { currentPosteId: '8', status: 'ACTIVE' };

  it.each([
    [{ currentPosteId: '7', status: 'INACTIVE' }, true],
    [moved, true],
    [{ currentPosteId: '7', status: 'ACTIVE' }, false],
    [{ currentPosteId: '007', status: 'ACTIVE' }, false],
    [{ currentPosteId: ' 7', status: 'ACTIVE' }, false],
    [{ currentPosteId: null, status: 'ACTIVE' }, true],
    [{ currentPosteId: '', status: 'ACTIVE' }, true],
  ])(
    'goes without a declared vacance once the magistrat %j has left the poste 7: %s',
    (magistrat, lapsed) => {
      expect(hasCommentLapsed(commentOn(magistrat), [])).toBe(lapsed);
    },
  );

  it('stays with the declared vacance of a magistrat who left', () => {
    expect(hasCommentLapsed(commentOn(moved), [ofConseiller])).toBe(false);
  });

  it.each<[string, DeclaredVacance]>([
    ['has lapsed', { ...ofConseiller, watched: null }],
    ['is on another poste', { ...ofConseiller, posteId: 8 }],
    ['is on another magistrat', { ...ofConseiller, magistratId: 'another' }],
  ])('goes with a magistrat who left when the declared vacance %s', (_, vacance) => {
    expect(hasCommentLapsed(commentOn(moved), [vacance])).toBe(true);
  });
});

describe('PosteComment', () => {
  it('erases a comment left with spaces only', () => {
    const comment = PosteComment.of({ juridictionId: 'TJ  GRASSE' });

    comment.write({ authorId: 'author', comment: '   ' });

    expect(comment.messages).toEqual([new PosteCommentErased({ juridictionId: 'TJ  GRASSE' })]);
  });

  it('writes the comment without its surrounding spaces', () => {
    const comment = PosteComment.of({ juridictionId: 'TJ  GRASSE' });

    comment.write({ authorId: 'author', comment: '  Souhaite partir en 2027 \n' });

    expect(comment.messages).toEqual([
      new PosteCommentWritten('author', 'Souhaite partir en 2027', { juridictionId: 'TJ  GRASSE' }),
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
