import * as crypto from 'node:crypto';

import postgres from 'postgres';
import { test as base, inject } from 'vitest';

import { makeApiClientFixture } from './fixtures/api-client.fixture.ts';
import {
  makeImpersonationFixture,
  makeLoggedInUserFixture,
  registerUser,
  type RoleEnum,
} from './fixtures/auth.fixture.ts';
import { makeDocsFixture } from './fixtures/docs.fixture.ts';
import { makeLolfiFixture } from './fixtures/lolfi.fixture.ts';
import { makeCreateSessionFixture } from './fixtures/session.fixture.ts';
import { applications } from './generated/api/sdk.ts';
import { CreateAppelACandidaturesDto, RegisterUserDto, SendApplicationDto } from './generated/api/types.ts';
import { makeHttpClient, TestStepsAdmin, TestStepsAgent, TestStepsMembre } from './steps.ts';
import { makeFile } from './utils/files.ts';
import { attachmentForm } from './utils/nomination-file-attachment.ts';
import * as seed from './utils/seed.ts';

/** a magistrat of the CA de Lyon unless the test names another juridiction */
type KnownMagistrat = {
  firstName: string;
  juridiction?: keyof typeof seed.juridictions;
  lastName: string;
  /** as LOLFI writes it: dd/MM/yyyy */
  nominationDate?: string;
};

// the SDK sends a binary body as JSON
export function sendAttachment(options: {
  baseUrl: string;
  body: Buffer | ReadableStream;
  id: string;
  token: string;
  type: string;
}) {
  return fetch(`${options.baseUrl}/api/public/v1/attachments/${options.id}`, {
    body: options.body,
    // a stream goes in chunks, without a `Content-Length`
    duplex: 'half',
    headers: { Authorization: `Bearer ${options.token}`, 'Content-Type': options.type },
    method: 'PUT',
  });
}

type TargetPoste = NonNullable<CreateAppelACandidaturesDto['targetPostes']>[number];

/** the profiled postes outlive their test and a precision typed again names an existing poste: each test types its own */
export function uniquePrecision(precision: string): string {
  return `${precision} ${crypto.randomUUID()}`;
}

/** a poste of the Cour de cassation as a line of the form sends it: not profiled and adapting nothing unless told */
export function targetPoste(fonction: TargetPoste['fonction'], props: Partial<TargetPoste> = {}): TargetPoste {
  return { adaptsGuidelines: false, fonction, profiled: false, ...props };
}

export const test = base
  .extend('baseUrl', { scope: 'worker' }, () => inject('apiUrl') ?? process.env.API_URL ?? 'http://localhost:3000')
  // for what the API does not serve: a stored file, a recorded anomaly, a state the API cannot reach
  // oxlint-disable-next-line no-empty-pattern -- vitest reads the dependencies of a fixture from this pattern
  .extend('sql', { scope: 'worker' }, ({}, { onCleanup }) => {
    const sql = postgres(inject('databaseUrl'), { onnotice: () => {} });
    onCleanup(() => sql.end());

    return sql;
  })
  .extend('logIn', ({ baseUrl }) => makeLoggedInUserFixture(baseUrl))
  .extend('impersonate', ({ baseUrl }) => makeImpersonationFixture(baseUrl))
  .extend('admin', ({ logIn }): Promise<TestStepsAdmin> => logIn('ADMIN'))
  .extend('teamMember', ({ logIn }): Promise<TestStepsAdmin> => logIn('TEAM_MEMBER'))
  .extend('membre', async ({ logIn }): Promise<TestStepsMembre> => logIn('MEMBRE_COMMUN'))
  .extend('agent', async ({ logIn }): Promise<TestStepsAgent> => logIn('SECRETARIAT_GENERAL'))

  .extend('registerUser', ({ baseUrl }) => {
    const client = makeHttpClient(baseUrl);

    return <Role extends RoleEnum>(
      user: Role | (Partial<Omit<RegisterUserDto, 'role'>> & { role: Role }),
    ): Promise<{
      id: string;
      firstName: string;
      lastName: string;
      email: string;
      password: string;
    }> => {
      return registerUser({ client, user });
    };
  })
  .extend('apiClients', ({ baseUrl, sql }) => makeApiClientFixture({ baseUrl, sql }))
  .extend('lolfi', ({ admin, baseUrl }) => makeLolfiFixture({ admin, baseUrl }))
  /**
   * magistrats LOLFI knows, who can apply to an appel, in the order of their names. One archive for all: each import
   * resyncs every session the run created, a few in a row slow the test down
   */
  .extend(
    'knownMagistrats',
    ({ lolfi, sql }) =>
      async <Names extends [KnownMagistrat, ...KnownMagistrat[]]>(
        ...names: Names
      ): Promise<{ [Index in keyof Names]: { externalId: string; id: string } }> => {
        const firstId = crypto.randomInt(1_000, 900_000 - names.length);
        const candidates = names.map(({ juridiction = 'CA  LYON', ...name }, index) => ({
          id: firstId + index,
          ...name,
          email: `${crypto.randomUUID()}@justice.fr`,
          poste: { grade: 'G3' as const, juridiction: seed.juridictions[juridiction], fonction: seed.fonctions.PR },
          targetPoste: {
            grade: 'G3' as const,
            juridiction: seed.juridictions['CA  GRENOBLE'],
            fonction: seed.fonctions.PR,
          },
        }));
        await lolfi.ingest([{ createdAt: '22/04/2026', candidates }]);
        const magistrats = await sql<{ email: string; externalId: string; id: string }[]>`
          select professional_email as email, external_id as "externalId", id
          from data_administration_context.magistrat
          where professional_email in ${sql(candidates.map(({ email }) => email))}
        `;

        return candidates.map(({ email }) => {
          const { externalId, id } = magistrats.find((magistrat) => magistrat.email === email)!;
          return { externalId, id };
        }) as { [Index in keyof Names]: { externalId: string; id: string } };
      },
  )
  .extend(
    'magistratId',
    async ({ knownMagistrats }) => (await knownMagistrats({ firstName: 'ETIENNE', lastName: 'TREVOUX' }))[0].id,
  )
  /** the CSM website sends a candidature: what the test leaves out is that of a plain deposit */
  .extend('sendCandidature', async ({ apiClients }) => {
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });

    return async ({
      candidatureId,
      ...sent
    }: Partial<SendApplicationDto> &
      Pick<SendApplicationDto, 'callForApplications' | 'magistrat' | 'target'> & { candidatureId: string }) => {
      await applications.sendApplication({
        body: {
          status: 'SUBMITTED',
          submittedAt: '2026-12-03T10:15:00+01:00',
          changedAt: sent.submittedAt ?? '2026-12-03T10:15:00+01:00',
          magistratStatus: 'VERIFIED',
          contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
          spouse: null,
          relatedMagistrats: [],
          priorProfession: null,
          attachment: null,
          ...sent,
        },
        client: site.http,
        path: { applicationId: candidatureId },
        throwOnError: true,
      });
    };
  })
  .extend('sessions', ({ admin, lolfi }) => makeCreateSessionFixture(admin, lolfi))
  .extend('docs', ({ admin, agent, registerUser, sessions }) =>
    makeDocsFixture({ admin, agent, registerUser, sessions }),
  )
  .extend('createAppel', ({ agent }) => async (body: CreateAppelACandidaturesDto) => {
    const { data } = await agent.appelsACandidatures.createAppelACandidatures({ body, throwOnError: true });
    return data.id;
  })
  /**
   * the postes of an appel of the Cour de cassation by their label as its form sends them back: an update keeps a poste by
   * the id its candidatures name
   */
  .extend('postesOf', ({ agent }) => async (appelId: string) => {
    const { data } = await agent.appelsACandidatures.findAppelACandidatures({
      path: { appelId },
      throwOnError: true,
    });
    return new Map(
      data.appel.targetPostes.map(({ chamber, label, fonction, ...line }) => [
        label,
        {
          adaptsGuidelines: line.adaptsGuidelines,
          chamber: chamber?.id ?? null,
          fonction: fonction.id,
          id: line.id,
          posteProfileId: line.posteProfileId,
          precision: line.precision,
          profiled: line.profiled,
        } satisfies TargetPoste & { id: string },
      ]),
    );
  })
  /** published straight in the base without the signed version that the action "Publier" requires */
  .extend('publishedAppel', ({ createAppel, sql }) => async (body: CreateAppelACandidaturesDto) => {
    const id = await createAppel(body);
    await sql`UPDATE nominations_context.appel_a_candidatures SET status = 'PUBLISHED' WHERE id = ${id}`;
    return id;
  })
  /** published with the version its signatory signed: only an administrator replaces it after */
  .extend(
    'signedAppel',
    ({ agent, createAppel }) =>
      async (body: CreateAppelACandidaturesDto & { deadline: string; publishedOn: string }) => {
        const id = await createAppel(body);
        const path = { appelId: id };
        await agent.appelsACandidatures.generateAppelACandidaturesDocument({
          body: { date: body.publishedOn, deadline: body.deadline, publishedOn: body.publishedOn },
          path,
          throwOnError: true,
        });
        const signed = makeFile({ name: 'Appel signé.pdf', type: 'application/pdf' });
        await agent.appelsACandidatures.addAppelACandidaturesAttachments({
          body: { files: [signed], form: attachmentForm({ type: 'SIGNED_DOCUMENT' }) },
          path,
          throwOnError: true,
        });
        await agent.appelsACandidatures.publishAppelACandidatures({
          body: { deadline: body.deadline, publishedOn: body.publishedOn },
          path,
          throwOnError: true,
        });
        return { id, signed };
      },
  );
