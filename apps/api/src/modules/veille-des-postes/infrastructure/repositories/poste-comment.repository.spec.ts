// oxlint-disable typescript/unbound-method
import { mock, type MockProxy } from 'vitest-mock-extended';

import type { JuridictionCommentDelegate, PosteCommentDelegate } from '../../../../generated/prisma/models';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { transactionalTest } from '../../../framework/database/transactional-test';
import { PosteComment } from '../../domain/poste-comment';
import type { CommentedPosteFinder } from '../finders/commented-poste.finder';
import type { DeclaredVacanceFinder } from '../finders/declared-vacance.finder';

import { PosteCommentRepository } from './poste-comment.repository';

describe('PosteCommentRepository', () => {
  let declaredVacances: MockProxy<DeclaredVacanceFinder>;
  let deleteLapsed: () => Promise<number>;
  let persist: (comment: PosteComment) => Promise<void>;
  let prisma: {
    $transaction: (fn: (client: object) => Promise<unknown>) => Promise<unknown>;
    juridictionComment: MockProxy<JuridictionCommentDelegate>;
    posteComment: MockProxy<PosteCommentDelegate>;
  };

  beforeEach(async () => {
    prisma = { $transaction: (fn) => fn(prisma), juridictionComment: mock(), posteComment: mock() };
    const { db, inTransaction } = await transactionalTest(prisma);
    declaredVacances = mock();
    declaredVacances.all.mockResolvedValue([]);
    const repository = new PosteCommentRepository(
      new Clock(),
      mock<CommentedPosteFinder>(),
      db,
      declaredVacances,
    );

    deleteLapsed = () => inTransaction(() => repository.deleteLapsed());
    persist = (comment) => inTransaction(() => repository.persist(comment));
  });

  it('reads no vacance without a comment that could lapse', async () => {
    prisma.posteComment.findMany.mockResolvedValue([]);

    await expect(deleteLapsed()).resolves.toBe(0);

    expect(declaredVacances.all).not.toHaveBeenCalled();
  });

  it('deletes nothing while every magistrat holds their poste', async () => {
    prisma.posteComment.findMany.mockResolvedValue([
      { magistrat: { currentPosteId: '7', status: 'ACTIVE' }, magistratId: 'kept', posteId: 7 },
    ] as never);

    await expect(deleteLapsed()).resolves.toBe(0);

    expect(prisma.posteComment.deleteMany).not.toHaveBeenCalled();
  });

  it('deletes only the comments of the magistrats who left without a declared vacance', async () => {
    prisma.posteComment.findMany.mockResolvedValue([
      { magistrat: { currentPosteId: '7', status: 'ACTIVE' }, magistratId: 'kept', posteId: 7 },
      { magistrat: { currentPosteId: '8', status: 'ACTIVE' }, magistratId: 'moved', posteId: 7 },
      { magistrat: { currentPosteId: '7', status: 'INACTIVE' }, magistratId: 'gone', posteId: 7 },
      { magistrat: { currentPosteId: '8', status: 'ACTIVE' }, magistratId: 'vacant', posteId: 7 },
    ] as never);
    declaredVacances.all.mockResolvedValue([
      {
        activeHeadIds: [],
        juridictionId: 'CC  PARIS',
        magistratId: 'vacant',
        posteId: 7,
        startDate: new DateOnly(2027, 3, 1),
        watched: 'CONSEILLER',
      },
    ]);

    await expect(deleteLapsed()).resolves.toBe(2);

    expect(prisma.posteComment.deleteMany).toHaveBeenCalledExactlyOnceWith({
      where: {
        OR: [
          { magistratId: 'moved', posteId: 7 },
          { magistratId: 'gone', posteId: 7 },
        ],
      },
    });
  });

  it('erases the comment of a juridiction on its juridiction', async () => {
    const comment = PosteComment.of({ juridictionId: 'TJ  GRASSE' });
    comment.write({ authorId: 'author', comment: '  ' });

    await persist(comment);

    expect(prisma.juridictionComment.deleteMany).toHaveBeenCalledExactlyOnceWith({
      where: { juridictionId: 'TJ  GRASSE' },
    });
    expect(prisma.posteComment.deleteMany).not.toHaveBeenCalled();
  });

  it('writes the comment of a juridiction on its juridiction', async () => {
    const comment = PosteComment.of({ juridictionId: 'TJ  GRASSE' });
    comment.write({ authorId: 'author', comment: 'Intérim' });

    await persist(comment);

    expect(prisma.juridictionComment.upsert).toHaveBeenCalledExactlyOnceWith({
      create: {
        authorId: 'author',
        comment: 'Intérim',
        juridictionId: 'TJ  GRASSE',
        updatedAt: expect.any(Date),
      },
      update: { authorId: 'author', comment: 'Intérim', updatedAt: expect.any(Date) },
      where: { juridictionId: 'TJ  GRASSE' },
    });
    expect(prisma.posteComment.upsert).not.toHaveBeenCalled();
  });
});
