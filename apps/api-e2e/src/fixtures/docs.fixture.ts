import type { LolfiArchiveContent } from 'lolfi';

import type {
  CreateOfficialReportDto,
  CreateOrUpdateOrdreDuJourDto,
  CreateOrUpdateJusticePresentationPlanDto,
} from '../generated/api/types.ts';
import type { TestStepsAdmin, TestStepsAgent } from '../steps.ts';
import * as seed from '../utils/seed.ts';
import type { CreatedSession, SessionStage } from './session.fixture.ts';

export const MEETING_DATE = { day: 10, month: 2, year: 2026 } as const;

const SESSION: LolfiArchiveContent['sessions'][number] = {
  candidates: [
    {
      civilite: 'M.',
      firstName: 'ANTONIO',
      lastName: 'GRAMSCI',
      position: { function: seed.functions.PR, grade: 'G3', jurisdiction: seed.jurisdictions['CA  AMIENS'] },
      targetPosition: { function: seed.functions.PR, grade: 'G3', jurisdiction: seed.jurisdictions['CA  REIMS'] },
    },
    {
      civilite: 'MME',
      firstName: 'HANNAH',
      lastName: 'ARENDT',
      position: { function: seed.functions.PR, grade: 'G3', jurisdiction: seed.jurisdictions['CA  GRENOBLE'] },
      targetPosition: { function: seed.functions.PR, grade: 'G3', jurisdiction: seed.jurisdictions['CA  LYON'] },
    },
  ],
  createdAt: '23/04/2026',
};

type DocStatus = 'DRAFT' | 'VALIDATED';

export type CreatedOrdreDuJour = { id: string; sessionId: string };

/** brings the documents of a session to a status, signed by the same président de séance, secrétaire de séance and justice contact */
export async function makeDocsFixture({
  admin,
  agent,
  registerUser,
  sessions,
}: {
  admin: TestStepsAdmin;
  agent: TestStepsAgent;
  registerUser: (role: 'SECRETARIAT_GENERAL' | 'MEMBRE_DU_PARQUET') => Promise<{ id: string }>;
  sessions: {
    createOne(session: LolfiArchiveContent['sessions'][number], stage?: SessionStage): Promise<CreatedSession>;
  };
}) {
  const presidentDeSeance = await registerUser('MEMBRE_DU_PARQUET');
  await admin.administration.updateRole({
    body: { role: 'PRESIDENT_PARQUET' },
    path: { userId: presidentDeSeance.id },
    throwOnError: true,
  });

  const secretaireDeSeance = await registerUser('SECRETARIAT_GENERAL');
  await admin.administration.updateRole({
    body: { role: 'SECRETAIRE_GENERAL' },
    path: { userId: secretaireDeSeance.id },
    throwOnError: true,
  });

  const { data: justiceContact } = await agent.docs.createJusticeContact({
    body: { name: `M. Vincent de la Porte, adjoint ${crypto.randomUUID()}` },
    throwOnError: true,
  });

  let presentMember: Promise<unknown> | undefined;

  async function session(stage: SessionStage = {}): Promise<CreatedSession> {
    const created = await sessions.createOne(SESSION, stage);
    await agent.sessions.validateSession({ path: { sessionId: created.id }, throwOnError: true });

    return created;
  }

  async function ordreDuJour(
    { files, id: sessionId }: CreatedSession,
    {
      files: listed = files,
      status = 'DRAFT',
      ...body
    }: Partial<Omit<CreateOrUpdateOrdreDuJourDto, 'nominationFileIds'>> & {
      files?: readonly { id: string }[];
      status?: DocStatus;
    } = {},
  ): Promise<CreatedOrdreDuJour> {
    const { data } = await agent.docs.createOrdreDuJour({
      body: {
        presidentDeSeanceId: presidentDeSeance.id,
        date: { day: 1, month: 2, year: 2026 },
        nominationFileIds: listed.map(({ id }) => id),
        sessionMeetingDate: MEETING_DATE,
        ...body,
      },
      path: { sessionId },
      throwOnError: true,
    });
    if (status === 'VALIDATED')
      await agent.docs.validateOrdreDuJour({ path: { ordreDuJourId: data.id }, throwOnError: true });

    return { id: data.id, sessionId };
  }

  async function officialReport(
    { id: ordreDuJourId, sessionId }: CreatedOrdreDuJour,
    {
      status = 'DRAFT',
      ...body
    }: Partial<Omit<CreateOfficialReportDto, 'ordreDuJourId'>> & { status?: DocStatus } = {},
  ): Promise<{ id: string }> {
    const { data } = await agent.docs.createOfficialReport({
      body: {
        absentMemberIds: [],
        presidentDeSeanceId: presidentDeSeance.id,
        hasRenunciation: true,
        justiceDepartmentContactId: justiceContact.id,
        ordreDuJourId,
        secretaireDeSeanceId: secretaireDeSeance.id,
        sessionMeetingDate: MEETING_DATE,
        sessionMeetingEndingTime: { hours: 18, minutes: 10, seconds: 0 },
        sessionMeetingTime: { hours: 18, minutes: 0, seconds: 0 },
        ...body,
      },
      path: { sessionId },
      throwOnError: true,
    });
    if (status === 'VALIDATED') {
      await agent.docs.validateOfficialReport({ path: { officialReportId: data.id }, throwOnError: true });
    }

    return { id: data.id };
  }

  async function notice(
    ordresDuJour: readonly [{ id: string }, ...{ id: string }[]],
    {
      status = 'DRAFT',
      ...body
    }: Partial<Omit<CreateOrUpdateJusticePresentationPlanDto, 'ordresDuJour'>> & {
      status?: DocStatus | 'PRESENTED';
    } = {},
  ): Promise<{ id: string }> {
    // the notice refuses a formation whose only present member presides it
    presentMember ??= registerUser('MEMBRE_DU_PARQUET');
    await presentMember;

    const { data } = await agent.docs.createJusticePresentationPlan({
      body: {
        absentMembers: [],
        presidentDeSeanceId: presidentDeSeance.id,
        date: MEETING_DATE,
        hasRenunciation: true,
        justiceContactId: justiceContact.id,
        ordresDuJour: ordresDuJour.map(({ id }) => ({ comment: null, id })),
        secretaireDeSeanceId: secretaireDeSeance.id,
        time: { hours: 9, minutes: 30, seconds: 0 },
        ...body,
      },
      throwOnError: true,
    });
    const path = { planId: data.id };

    if (status !== 'DRAFT') {
      // the notice holds no text until it is read, and the pdf has none without it
      await agent.docs.generatePresentationPlanHtml({ path, throwOnError: true });
      await agent.docs.validatePresentationPlan({ path, throwOnError: true });
    }
    if (status === 'PRESENTED') {
      await agent.docs.presentPlan({
        body: { endTime: { hours: 11, minutes: 0, seconds: 0 } },
        path,
        throwOnError: true,
      });
    }

    return { id: data.id };
  }

  return {
    presidentDeSeance: { id: presidentDeSeance.id },
    justiceContact,
    notice,
    officialReport,
    ordreDuJour,
    secretaireDeSeance: { id: secretaireDeSeance.id },
    session,
  };
}
