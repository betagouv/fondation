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
import { CreateCallForApplicationsDto, RegisterUserDto } from './generated/api/types.ts';
import { makeHttpClient, TestStepsAdmin, TestStepsAgent, TestStepsMember } from './steps.ts';
import * as seed from './utils/seed.ts';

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
  .extend('member', async ({ logIn }): Promise<TestStepsMember> => logIn('MEMBRE_COMMUN'))
  .extend('agent', async ({ logIn }): Promise<TestStepsAgent> => logIn('ADJOINT_SECRETAIRE_GENERAL'))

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
  /** a magistrat LOLFI knows, who can apply to a call */
  .extend('magistratId', async ({ lolfi, sql }) => {
    const email = `${crypto.randomUUID()}@justice.fr`;
    await lolfi.ingest([
      {
        createdAt: '22/04/2026',
        candidates: [
          {
            id: crypto.randomInt(1_000, 900_000),
            firstName: 'ETIENNE',
            lastName: 'TREVOUX',
            email,
            position: { grade: 'G3', jurisdiction: seed.jurisdictions['CA  LYON'], function: seed.functions.PR },
            targetPosition: {
              grade: 'G3',
              jurisdiction: seed.jurisdictions['CA  GRENOBLE'],
              function: seed.functions.PR,
            },
          },
        ],
      },
    ]);
    const [magistrat] = await sql<{ id: string }[]>`
      select id from data_administration_context.magistrat where professional_email = ${email}
    `;

    return magistrat!.id;
  })
  .extend('sessions', ({ admin, lolfi }) => makeCreateSessionFixture(admin, lolfi))
  .extend('docs', ({ admin, agent, registerUser, sessions }) =>
    makeDocsFixture({ admin, agent, registerUser, sessions }),
  )
  .extend('createCall', ({ agent }) => async (body: CreateCallForApplicationsDto) => {
    const { data } = await agent.callsForApplications.createCallForApplications({ body, throwOnError: true });
    return data.id;
  })
  /** until the action « Publier » exists (FON-791) */
  .extend('publishedCall', ({ createCall, sql }) => async (body: CreateCallForApplicationsDto) => {
    const id = await createCall(body);
    await sql`UPDATE nominations_context.call_for_applications SET status = 'PUBLISHED' WHERE id = ${id}`;
    return id;
  });
