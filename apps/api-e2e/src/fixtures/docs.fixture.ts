import type { LolfiArchiveContent } from 'lolfi';

import type {
  CreateProcesVerbalDto,
  CreateOrUpdateOrdreDuJourDto,
  CreateOrUpdateNoticeDeRestitutionDto,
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
      poste: { fonction: seed.fonctions.PR, grade: 'G3', juridiction: seed.juridictions['CA  AMIENS'] },
      targetPoste: { fonction: seed.fonctions.PR, grade: 'G3', juridiction: seed.juridictions['CA  REIMS'] },
    },
    {
      civilite: 'MME',
      firstName: 'HANNAH',
      lastName: 'ARENDT',
      poste: { fonction: seed.fonctions.PR, grade: 'G3', juridiction: seed.juridictions['CA  GRENOBLE'] },
      targetPoste: { fonction: seed.fonctions.PR, grade: 'G3', juridiction: seed.juridictions['CA  LYON'] },
    },
  ],
  createdAt: '23/04/2026',
};

type DocStatus = 'DRAFT' | 'VALIDATED';

export type CreatedOrdreDuJour = { id: string; sessionId: string };

/** brings the documents of a session to a status, signed by the same président de séance, secrétaire de séance and représentant de la DSJ */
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

  const { data: representantDsj } = await agent.docs.createRepresentantDsj({
    body: { name: `M. Vincent de la Porte, adjoint ${crypto.randomUUID()}` },
    throwOnError: true,
  });

  let presentMembre: Promise<unknown> | undefined;

  async function session(stage: SessionStage = {}): Promise<CreatedSession> {
    const created = await sessions.createOne(SESSION, stage);
    await agent.sessions.validateSession({ path: { sessionId: created.id }, throwOnError: true });

    return created;
  }

  async function ordreDuJour(
    { files: propositions, id: sessionId }: CreatedSession,
    {
      propositions: listed = propositions,
      status = 'DRAFT',
      ...body
    }: Partial<Omit<CreateOrUpdateOrdreDuJourDto, 'propositionIds'>> & {
      propositions?: readonly { id: string }[];
      status?: DocStatus;
    } = {},
  ): Promise<CreatedOrdreDuJour> {
    const { data } = await agent.docs.createOrdreDuJour({
      body: {
        date: { day: 1, month: 2, year: 2026 },
        presidentDeSeanceId: presidentDeSeance.id,
        propositionIds: listed.map(({ id }) => id),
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

  async function procesVerbal(
    { id: ordreDuJourId, sessionId }: CreatedOrdreDuJour,
    { status = 'DRAFT', ...body }: Partial<Omit<CreateProcesVerbalDto, 'ordreDuJourId'>> & { status?: DocStatus } = {},
  ): Promise<{ id: string }> {
    const { data } = await agent.docs.createProcesVerbal({
      body: {
        absentMembreIds: [],
        hasRenunciation: true,
        ordreDuJourId,
        presidentDeSeanceId: presidentDeSeance.id,
        representantDsjId: representantDsj.id,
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
      await agent.docs.validateProcesVerbal({ path: { procesVerbalId: data.id }, throwOnError: true });
    }

    return { id: data.id };
  }

  async function notice(
    ordresDuJour: readonly [{ id: string }, ...{ id: string }[]],
    {
      status = 'DRAFT',
      ...body
    }: Partial<Omit<CreateOrUpdateNoticeDeRestitutionDto, 'ordresDuJour'>> & {
      status?: DocStatus | 'RESTITUE';
    } = {},
  ): Promise<{ id: string }> {
    // the notice refuses a formation whose only present membre presides it
    presentMembre ??= registerUser('MEMBRE_DU_PARQUET');
    await presentMembre;

    const { data } = await agent.docs.createNoticeDeRestitution({
      body: {
        absentMembres: [],
        date: MEETING_DATE,
        hasRenunciation: true,
        ordresDuJour: ordresDuJour.map(({ id }) => ({ comment: null, id })),
        presidentDeSeanceId: presidentDeSeance.id,
        representantDsjId: representantDsj.id,
        secretaireDeSeanceId: secretaireDeSeance.id,
        time: { hours: 9, minutes: 30, seconds: 0 },
        ...body,
      },
      throwOnError: true,
    });
    const path = { noticeDeRestitutionId: data.id };

    if (status !== 'DRAFT') {
      // the notice holds no text until it is read, and the pdf has none without it
      await agent.docs.generateNoticeDeRestitutionHtml({ path, throwOnError: true });
      await agent.docs.validateNoticeDeRestitution({ path, throwOnError: true });
    }
    if (status === 'RESTITUE') {
      await agent.docs.restituerNoticeDeRestitution({
        body: { endTime: { hours: 11, minutes: 0, seconds: 0 } },
        path,
        throwOnError: true,
      });
    }

    return { id: data.id };
  }

  return {
    notice,
    ordreDuJour,
    presidentDeSeance: { id: presidentDeSeance.id },
    procesVerbal,
    representantDsj,
    secretaireDeSeance: { id: secretaireDeSeance.id },
    session,
  };
}
