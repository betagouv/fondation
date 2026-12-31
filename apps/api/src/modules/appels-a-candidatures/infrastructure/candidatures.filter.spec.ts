import { Global, type INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ClsModule } from 'nestjs-cls';

import { ApiScopeGuard } from '../../api-clients/infrastructure/api-scope.guard';
import { ExceptionModule } from '../../framework/exception';
import { WideEvent } from '../../framework/wide-event';
import { AppelsACandidaturesService } from '../appels-a-candidatures.service';
import { CandidaturesPublicController } from '../candidatures.public.controller';
import {
  CandidatureClosed,
  CandidatureMismatch,
  CandidatureWithdrawn,
  DeadlinePassed,
  MissingAttachment,
  UnknownAppel,
  UnknownMagistrat,
  UnknownTarget,
} from '../domain/candidature';
import { FileTooLarge, UnsupportedFormat } from '../domain/candidature-attachment';

const CANDIDATURE_ID = '0b9a4c2e-6f1d-4e7a-9c3b-2d8e5f1a7b6c';

const SENT = {
  appelACandidatures: { id: '5e2d8c1a-3b7f-4a9e-8d6c-1f4b2a9e7c3d' },
  attachment: null,
  changedAt: '2026-12-03T10:15:00+01:00',
  contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
  magistrat: { id: '9c4e1b7a-2d8f-4e3a-b6c1-7a5d2e9f4b8c' },
  magistratStatus: 'VERIFIED',
  priorProfession: null,
  relatedMagistrats: [],
  spouse: null,
  status: 'SUBMITTED',
  submittedAt: '2026-12-03T10:15:00+01:00',
  target: { id: 'TJ  GRASSE' },
};

const receiveAttachment = vi.fn();
const sendCandidature = vi.fn();

@Global()
@Module({
  controllers: [CandidaturesPublicController],
  exports: [WideEvent],
  imports: [ClsModule.forRoot({ global: true }), ExceptionModule],
  providers: [
    WideEvent,
    { provide: AppelsACandidaturesService, useValue: { receiveAttachment, sendCandidature } },
  ],
})
class TestModule {}

describe('CandidaturesFilter', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [TestModule] })
      .overrideGuard(ApiScopeGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication({ logger: false });
    WideEvent.mount(app);
    await app.listen(0);
  });

  afterAll(() => app.close());

  beforeEach(() => {
    receiveAttachment.mockReset();
    sendCandidature.mockReset();
  });

  async function send(candidatureId: string) {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const response = await fetch(`${await app.getUrl()}/api/public/v1/candidatures/${candidatureId}`, {
      body: JSON.stringify(SENT),
      headers: { 'Content-Type': 'application/json' },
      method: 'PUT',
    });
    const body: unknown = await response.json();
    vi.restoreAllMocks();

    return { body, status: response.status };
  }

  it.each([
    { error: 'CANDIDATURE_MISMATCH', Refusal: CandidatureMismatch, status: 400 },
    { error: 'UNKNOWN_APPEL', Refusal: UnknownAppel, status: 404 },
    { error: 'UNKNOWN_MAGISTRAT', Refusal: UnknownMagistrat, status: 404 },
    { error: 'UNKNOWN_TARGET', Refusal: UnknownTarget, status: 409 },
    { error: 'DEADLINE_PASSED', Refusal: DeadlinePassed, status: 409 },
    { error: 'CANDIDATURE_WITHDRAWN', Refusal: CandidatureWithdrawn, status: 409 },
    { error: 'CANDIDATURE_CLOSED', Refusal: CandidatureClosed, status: 409 },
    { error: 'MISSING_ATTACHMENT', Refusal: MissingAttachment, status: 409 },
  ])('should answer $Refusal.name with $status and $error', async ({ error, Refusal, status }) => {
    sendCandidature.mockRejectedValueOnce(new Refusal());

    expect(await send(CANDIDATURE_ID)).toEqual({
      body: {
        error,
        path: `/api/public/v1/candidatures/${CANDIDATURE_ID}`,
        statusCode: status,
        timestamp: expect.any(String),
      },
      status,
    });
  });

  it('should refuse an identifier that is not a UUID without an error a refusal of the contract would be mistaken for', async () => {
    expect(await send('not-a-uuid')).toEqual({
      body: {
        message: 'Validation failed (uuid is expected)',
        path: '/api/public/v1/candidatures/not-a-uuid',
        statusCode: 400,
        timestamp: expect.any(String),
      },
      status: 400,
    });
    expect(sendCandidature).not.toHaveBeenCalled();
  });

  it.each([
    { error: 'FILE_TOO_LARGE', Refusal: FileTooLarge, status: 413 },
    { error: 'UNSUPPORTED_FORMAT', Refusal: UnsupportedFormat, status: 415 },
  ])(
    'should answer $Refusal.name of an attachment with $status and $error',
    async ({ error, Refusal, status }) => {
      receiveAttachment.mockRejectedValueOnce(new Refusal());

      vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
      const response = await fetch(`${await app.getUrl()}/api/public/v1/attachments/${CANDIDATURE_ID}`, {
        body: '%PDF-1.7',
        headers: { 'Content-Type': 'application/pdf' },
        method: 'PUT',
      });
      const body: unknown = await response.json();
      vi.restoreAllMocks();

      expect({ body, status: response.status }).toEqual({
        body: {
          error,
          path: `/api/public/v1/attachments/${CANDIDATURE_ID}`,
          statusCode: status,
          timestamp: expect.any(String),
        },
        status,
      });
    },
  );

  it('should close the connection when it refuses an attachment before the end of its body', async () => {
    receiveAttachment.mockRejectedValueOnce(new FileTooLarge());

    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const response = await fetch(`${await app.getUrl()}/api/public/v1/attachments/${CANDIDATURE_ID}`, {
      // never ends
      body: new ReadableStream({
        start: (controller) => controller.enqueue(new TextEncoder().encode('%PDF-1.7')),
      }),
      duplex: 'half',
      headers: { 'Content-Type': 'application/pdf' },
      method: 'PUT',
    });
    vi.restoreAllMocks();

    expect({ connection: response.headers.get('connection'), status: response.status }).toEqual({
      connection: 'close',
      status: 413,
    });
  });
});
