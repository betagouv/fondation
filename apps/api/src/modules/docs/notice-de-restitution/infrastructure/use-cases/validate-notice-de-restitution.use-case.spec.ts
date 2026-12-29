// oxlint-disable typescript/unbound-method
import { mock, type MockProxy } from 'vitest-mock-extended';

import {
  NoticeDeRestitutionDelegate,
  NoticeDeRestitutionRemovedOrdreDuJourDelegate,
  NoticeDeRestitutionToOrdreDuJourDelegate,
} from '../../../../../generated/prisma/models';
import { Clock } from '../../../../framework/clock';
import { transactionalTest } from '../../../../framework/database/transactional-test';
import { Files } from '../../../../framework/files';
import { FindNoticeDeRestitutionDocumentPdfQuery } from '../queries/find-notice-de-restitution-document-pdf.query';
import { NoticeDeRestitutionRepository } from '../repositories/notice-de-restitution.repository';

import { ValidateNoticeDeRestitutionUseCase } from './validate-notice-de-restitution.use-case';

describe('ValidateNoticeDeRestitutionUseCase', () => {
  let prisma: {
    $queryRawTyped: ReturnType<typeof vi.fn>;
    $transaction: (fn: (client: object) => Promise<unknown>) => Promise<unknown>;
    noticeDeRestitution: MockProxy<NoticeDeRestitutionDelegate>;
    noticeDeRestitutionRemovedOrdreDuJour: MockProxy<NoticeDeRestitutionRemovedOrdreDuJourDelegate>;
    noticeDeRestitutionToOrdreDuJour: MockProxy<NoticeDeRestitutionToOrdreDuJourDelegate>;
  };
  let files: MockProxy<Files>;
  let run: <T>(handle: () => Promise<T>) => Promise<T>;
  let useCase: ValidateNoticeDeRestitutionUseCase;

  const rendered = { id: 'rendered-id', path: ['docs', 'rendered-id.pdf'] };
  const stored = { html: '<p>Notice</p>', ordresDuJour: [{ ordreDuJourId: 'ordre-du-jour-id' }] };

  beforeEach(async () => {
    prisma = {
      $queryRawTyped: vi.fn(),
      $transaction: (fn) => fn(prisma),
      noticeDeRestitution: mock(),
      noticeDeRestitutionRemovedOrdreDuJour: mock(),
      noticeDeRestitutionToOrdreDuJour: mock(),
    };

    const { db, inContext } = await transactionalTest(prisma);
    run = inContext;

    const pdfQuery = mock<FindNoticeDeRestitutionDocumentPdfQuery>();
    pdfQuery.render.mockResolvedValue({ html: stored.html, pdf: rendered });

    files = mock<Files>();
    useCase = new ValidateNoticeDeRestitutionUseCase(
      new Clock(),
      db,
      files,
      pdfQuery,
      mock<NoticeDeRestitutionRepository>(),
    );

    prisma.noticeDeRestitution.findUnique.mockResolvedValueOnce({
      ordresDuJour: stored.ordresDuJour,
      pdfId: null,
    } as never);
    prisma.noticeDeRestitutionToOrdreDuJour.findMany.mockResolvedValue([]);
  });

  it('should attach the rendered PDF to the notice it validates', async () => {
    prisma.noticeDeRestitution.findUnique.mockResolvedValueOnce({ ...stored, pdfId: null } as never);

    await run(() => useCase.handle({ id: 'notice-id', validatorId: 'validator-id' }));

    expect(prisma.noticeDeRestitution.update).toHaveBeenCalledOnce();
    expect(files.delete).not.toHaveBeenCalled();
  });

  it('should delete the rendered PDF when another validation took the notice meanwhile', async () => {
    prisma.noticeDeRestitution.findUnique.mockResolvedValueOnce({
      ...stored,
      pdfId: 'other-id',
    } as never);

    await run(() => useCase.handle({ id: 'notice-id', validatorId: 'validator-id' }));

    expect(prisma.noticeDeRestitution.update).not.toHaveBeenCalled();
    expect(files.delete).toHaveBeenCalledExactlyOnceWith([rendered]);
  });
});
