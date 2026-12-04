import { Global, type INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ClsModule } from 'nestjs-cls';

import { ApiScopeGuard } from '../../api-clients/infrastructure/api-scope.guard';
import { ExceptionModule } from '../../framework/exception';
import { WideEvent } from '../../framework/wide-event';
import { ApplicationsPublicController } from '../applications.public.controller';
import { CallsForApplicationsService } from '../calls-for-applications.service';
import {
  ApplicationMismatch,
  ApplicationWithdrawn,
  DeadlinePassed,
  UnknownCall,
  UnknownMagistrat,
  UnknownTarget,
} from '../domain/application';

const APPLICATION_ID = '0b9a4c2e-6f1d-4e7a-9c3b-2d8e5f1a7b6c';

const SENT = {
  callForApplications: { id: '5e2d8c1a-3b7f-4a9e-8d6c-1f4b2a9e7c3d' },
  magistrat: { id: '9c4e1b7a-2d8f-4e3a-b6c1-7a5d2e9f4b8c' },
  target: { id: 'TJ  GRASSE' },
  status: 'SUBMITTED',
  submittedAt: '2026-12-03T10:15:00+01:00',
  changedAt: '2026-12-03T10:15:00+01:00',
  magistratStatus: 'VERIFIED',
  contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
  spouse: null,
  relatedMagistrats: [],
  priorProfession: null,
  attachment: null,
};

const sendApplication = vi.fn();

@Global()
@Module({
  controllers: [ApplicationsPublicController],
  exports: [WideEvent],
  imports: [ClsModule.forRoot({ global: true }), ExceptionModule],
  providers: [WideEvent, { provide: CallsForApplicationsService, useValue: { sendApplication } }],
})
class TestModule {}

describe('ApplicationsFilter', () => {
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

  beforeEach(() => sendApplication.mockReset());

  async function send(applicationId: string) {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const response = await fetch(`${await app.getUrl()}/api/public/v1/applications/${applicationId}`, {
      body: JSON.stringify(SENT),
      headers: { 'Content-Type': 'application/json' },
      method: 'PUT',
    });
    const body: unknown = await response.json();
    vi.restoreAllMocks();

    return { body, status: response.status };
  }

  it.each([
    { error: 'APPLICATION_MISMATCH', Refusal: ApplicationMismatch, status: 400 },
    { error: 'UNKNOWN_CALL', Refusal: UnknownCall, status: 404 },
    { error: 'UNKNOWN_MAGISTRAT', Refusal: UnknownMagistrat, status: 404 },
    { error: 'UNKNOWN_TARGET', Refusal: UnknownTarget, status: 409 },
    { error: 'DEADLINE_PASSED', Refusal: DeadlinePassed, status: 409 },
    { error: 'APPLICATION_WITHDRAWN', Refusal: ApplicationWithdrawn, status: 409 },
  ])('should answer $Refusal.name with $status and $error', async ({ error, Refusal, status }) => {
    sendApplication.mockRejectedValueOnce(new Refusal());

    expect(await send(APPLICATION_ID)).toEqual({
      body: {
        error,
        path: `/api/public/v1/applications/${APPLICATION_ID}`,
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
        path: '/api/public/v1/applications/not-a-uuid',
        statusCode: 400,
        timestamp: expect.any(String),
      },
      status: 400,
    });
    expect(sendApplication).not.toHaveBeenCalled();
  });
});
