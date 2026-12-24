import * as crypto from 'node:crypto';

import type { Sql } from 'postgres';

import { test } from '../fixtures.ts';
import type { ApiClientFixture } from '../fixtures/api-client.fixture.ts';
import type { LolfiFixture } from '../fixtures/lolfi.fixture.ts';
import { magistrats } from '../generated/api/sdk.ts';
import type { TestStepsAdmin } from '../steps.ts';
import * as seed from '../utils/seed.ts';

function randomEmail(): string {
  return `${crypto.randomUUID()}@exemple.fr`;
}

/** an extraction holding this magistrat only so the ones of the previous extraction are no longer active */
async function ingestMagistrat(lolfi: LolfiFixture, sql: Sql, lolfiEmail = randomEmail()): Promise<string> {
  await lolfi.ingest([
    {
      candidates: [
        {
          email: lolfiEmail,
          firstName: 'ETIENNE',
          id: crypto.randomInt(1_000, 900_000),
          lastName: 'TREVOUX',
          position: { function: seed.functions.PR, grade: 'G3', jurisdiction: seed.jurisdictions['CA  LYON'] },
          targetPosition: {
            function: seed.functions.PR,
            grade: 'G3',
            jurisdiction: seed.jurisdictions['CA  GRENOBLE'],
          },
        },
      ],
      createdAt: '22/04/2026',
    },
  ]);
  const [magistrat] = await sql<{ id: string }[]>`
    select id from data_administration_context.magistrat where professional_email = ${lolfiEmail}
  `;
  return magistrat!.id;
}

function sharingCandidate(email: string, firstName: string, lastName: string) {
  return {
    email,
    firstName,
    id: crypto.randomInt(1_000, 900_000),
    lastName,
    position: { function: seed.functions.PR, grade: 'G3' as const, jurisdiction: seed.jurisdictions['CA  LYON'] },
    targetPosition: {
      function: seed.functions.PR,
      grade: 'G3' as const,
      jurisdiction: seed.jurisdictions['CA  GRENOBLE'],
    },
  };
}

/** Marie DUPONT and Jean MARTIN share an address in LOLFI that an administrator attaches to Marie */
async function attachSharedAddressToMarie(props: {
  admin: TestStepsAdmin;
  apiClients: ApiClientFixture;
  email: string;
  lolfi: LolfiFixture;
  sql: Sql;
}) {
  const { admin, apiClients, email, lolfi, sql } = props;
  // LOLFI keeps the address as typed while Fondation attaches it in lower case
  const jeanCandidate = sharingCandidate(email.toUpperCase(), 'JEAN', 'MARTIN');
  await lolfi.ingest([
    { candidates: [sharingCandidate(email.toUpperCase(), 'MARIE', 'DUPONT'), jeanCandidate], createdAt: '22/04/2026' },
  ]);
  const [jean, marie] = await sql<{ id: string }[]>`
    select id from data_administration_context.magistrat where lower(professional_email) = ${email} order by first_name
  `;
  const site = await apiClients.authenticated({ scopes: ['magistrats:identification'] });
  await magistrats.identifyMagistrat({ body: { email }, client: site.http });
  const listed = await admin.magistrats.listUnrecognisedMagistratEmails({ query: { limit: 200 }, throwOnError: true });
  await admin.magistrats.attachUnrecognisedMagistratEmail({
    body: { magistratId: marie!.id },
    path: { id: listed.data.items.find((item) => item.email === email)!.id },
    throwOnError: true,
  });
  return { jean: jean!.id, jeanCandidate, marie: marie!.id, site };
}

test.describe('unrecognised magistrat emails', () => {
  test('should show an administrator an address the website could not identify', async ({
    admin,
    apiClients,
    expect,
  }) => {
    const email = randomEmail();
    const site = await apiClients.authenticated({ scopes: ['magistrats:identification'] });

    await magistrats.identifyMagistrat({ body: { email: email.toUpperCase() }, client: site.http });

    const { data } = await admin.magistrats.listUnrecognisedMagistratEmails({
      query: { limit: 200 },
      throwOnError: true,
    });
    expect(data.items.find((item) => item.email === email)).toEqual({
      email,
      id: expect.any(String),
      lastAttemptAt: expect.any(String),
    });
  });

  test('should sort the addresses by the column picked', async ({ admin, apiClients, expect }) => {
    const prefix = crypto.randomUUID();
    const emails = [`${prefix}-a@exemple.fr`, `${prefix}-b@exemple.fr`];
    const site = await apiClients.authenticated({ scopes: ['magistrats:identification'] });
    for (const email of emails) await magistrats.identifyMagistrat({ body: { email }, client: site.http });
    const listed = (sortBy?: 'email' | 'lastAttemptAt', sortDesc?: 'true') =>
      admin.magistrats
        .listUnrecognisedMagistratEmails({ query: { limit: 200, sortBy, sortDesc }, throwOnError: true })
        .then(({ data }) => data.items.map((item) => item.email).filter((email) => email.startsWith(prefix)));

    expect({ byEmail: await listed('email'), latestFirst: await listed() }).toEqual({
      byEmail: [emails[0], emails[1]],
      latestFirst: [emails[1], emails[0]],
    });
  });

  test('should no longer show an attempt older than 30 days', async ({ admin, expect, sql }) => {
    const email = randomEmail();
    await sql`
      insert into identity_and_access_context.unrecognised_magistrat_email (email, id, last_attempt_at)
      values (${email}, ${crypto.randomUUID()}, now() - interval '31 days')
    `;

    const { data } = await admin.magistrats.listUnrecognisedMagistratEmails({
      query: { limit: 200 },
      throwOnError: true,
    });

    expect(data.items.some((item) => item.email === email)).toBe(false);
  });

  test('should identify a magistrat by the address an administrator attached', async ({
    admin,
    apiClients,
    expect,
    lolfi,
    sql,
  }) => {
    const email = randomEmail();
    const magistratId = await ingestMagistrat(lolfi, sql);
    const site = await apiClients.authenticated({ scopes: ['magistrats:identification'] });
    await magistrats.identifyMagistrat({ body: { email }, client: site.http });
    const listed = await admin.magistrats.listUnrecognisedMagistratEmails({
      query: { limit: 200 },
      throwOnError: true,
    });
    const unrecognised = listed.data.items.find((item) => item.email === email)!;

    await admin.magistrats.attachUnrecognisedMagistratEmail({
      body: { magistratId: magistratId },
      path: { id: unrecognised.id },
      throwOnError: true,
    });

    const identified = await magistrats.identifyMagistrat({ body: { email }, client: site.http });
    const after = await admin.magistrats.listUnrecognisedMagistratEmails({ query: { limit: 200 }, throwOnError: true });
    expect({
      identified: identified.data,
      listed: after.data.items.some((item) => item.email === email),
    }).toEqual({ identified: { magistrat: { id: magistratId }, status: 'ACTIVE' }, listed: false });
  });

  test('should no longer show an address an administrator set aside', async ({ admin, apiClients, expect }) => {
    const email = randomEmail();
    const site = await apiClients.authenticated({ scopes: ['magistrats:identification'] });
    await magistrats.identifyMagistrat({ body: { email }, client: site.http });
    const listed = await admin.magistrats.listUnrecognisedMagistratEmails({
      query: { limit: 200 },
      throwOnError: true,
    });

    await admin.magistrats.dismissUnrecognisedMagistratEmail({
      path: { id: listed.data.items.find((item) => item.email === email)!.id },
      throwOnError: true,
    });

    const { data } = await admin.magistrats.listUnrecognisedMagistratEmails({
      query: { limit: 200 },
      throwOnError: true,
    });
    expect(data.items.some((item) => item.email === email)).toBe(false);
  });

  test('should tell an administrator that another one already handled the address', async ({
    admin,
    apiClients,
    expect,
  }) => {
    const email = randomEmail();
    const site = await apiClients.authenticated({ scopes: ['magistrats:identification'] });
    await magistrats.identifyMagistrat({ body: { email }, client: site.http });
    const listed = await admin.magistrats.listUnrecognisedMagistratEmails({
      query: { limit: 200 },
      throwOnError: true,
    });
    const path = { id: listed.data.items.find((item) => item.email === email)!.id };
    await admin.magistrats.dismissUnrecognisedMagistratEmail({ path, throwOnError: true });

    const { error, response } = await admin.magistrats.dismissUnrecognisedMagistratEmail({ path });

    expect({ error, status: response?.status }).toEqual({
      error: expect.objectContaining({ validationError: 'Cette adresse a déjà été traitée' }),
      status: 409,
    });
  });

  test('should no longer identify a magistrat by the address an administrator detached', async ({
    admin,
    agent,
    apiClients,
    expect,
    lolfi,
    sql,
  }) => {
    const email = randomEmail();
    const magistratId = await ingestMagistrat(lolfi, sql);
    const site = await apiClients.authenticated({ scopes: ['magistrats:identification'] });
    await magistrats.identifyMagistrat({ body: { email }, client: site.http });
    const listed = await admin.magistrats.listUnrecognisedMagistratEmails({
      query: { limit: 200 },
      throwOnError: true,
    });
    await admin.magistrats.attachUnrecognisedMagistratEmail({
      body: { magistratId },
      path: { id: listed.data.items.find((item) => item.email === email)!.id },
      throwOnError: true,
    });
    const attached = await agent.magistrats.listMagistratEmails({ path: { magistratId }, throwOnError: true });
    const attachedEmail = attached.data.items.find((item) => item.source === 'FONDATION')!;

    await admin.magistrats.detachMagistratEmail({
      path: { attachedEmailId: attachedEmail.id, magistratId },
      throwOnError: true,
    });

    const identified = await magistrats.identifyMagistrat({ body: { email }, client: site.http });
    const after = await agent.magistrats.listMagistratEmails({ path: { magistratId }, throwOnError: true });
    expect({ attached: attached.data.items, after: after.data.items, identified: identified.data }).toEqual({
      after: [expect.objectContaining({ source: 'LOLFI' })],
      attached: [
        expect.objectContaining({ source: 'LOLFI' }),
        {
          attachedAt: expect.any(String),
          attachedBy: { id: admin['@user']!.id, name: expect.any(String) },
          email,
          id: expect.any(String),
          source: 'FONDATION',
        },
      ],
      identified: { status: 'UNKNOWN' },
    });
  });

  test('should no longer offer an address the website now recognises', async ({
    admin,
    apiClients,
    expect,
    lolfi,
    sql,
  }) => {
    const email = randomEmail();
    const site = await apiClients.authenticated({ scopes: ['magistrats:identification'] });
    await magistrats.identifyMagistrat({ body: { email }, client: site.http });
    await ingestMagistrat(lolfi, sql, email);

    const identified = await magistrats.identifyMagistrat({ body: { email }, client: site.http });

    const { data } = await admin.magistrats.listUnrecognisedMagistratEmails({
      query: { limit: 200 },
      throwOnError: true,
    });
    expect({
      identified: identified.data?.status,
      listed: data.items.some((item) => item.email === email),
    }).toEqual({ identified: 'ACTIVE', listed: false });
  });

  test('should no longer identify an attached magistrat who left the extraction', async ({
    admin,
    apiClients,
    expect,
    lolfi,
    sql,
  }) => {
    const email = randomEmail();
    const magistratId = await ingestMagistrat(lolfi, sql);
    const site = await apiClients.authenticated({ scopes: ['magistrats:identification'] });
    await magistrats.identifyMagistrat({ body: { email }, client: site.http });
    const listed = await admin.magistrats.listUnrecognisedMagistratEmails({
      query: { limit: 200 },
      throwOnError: true,
    });
    await admin.magistrats.attachUnrecognisedMagistratEmail({
      body: { magistratId },
      path: { id: listed.data.items.find((item) => item.email === email)!.id },
      throwOnError: true,
    });
    await ingestMagistrat(lolfi, sql);

    const { data } = await magistrats.identifyMagistrat({ body: { email }, client: site.http });

    expect(data).toEqual({ status: 'UNKNOWN' });
  });

  test('should show once an address shared in LOLFI and name its holder to the other magistrat', async ({
    admin,
    agent,
    apiClients,
    expect,
    lolfi,
    sql,
  }) => {
    const email = randomEmail();
    const { jean, marie } = await attachSharedAddressToMarie({ admin, apiClients, email, lolfi, sql });

    const ofMarie = await agent.magistrats.listMagistratEmails({ path: { magistratId: marie }, throwOnError: true });
    const ofJean = await agent.magistrats.listMagistratEmails({ path: { magistratId: jean }, throwOnError: true });

    expect({ jean: ofJean.data.items, marie: ofMarie.data.items }).toEqual({
      jean: [{ attachedTo: { id: marie, name: 'DUPONT Marie' }, email, source: 'LOLFI' }],
      marie: [expect.objectContaining({ email, source: 'FONDATION' })],
    });
  });

  test('should no longer name a holder who left the extraction', async ({
    admin,
    agent,
    apiClients,
    expect,
    lolfi,
    sql,
  }) => {
    const email = randomEmail();
    const { jean, jeanCandidate, site } = await attachSharedAddressToMarie({ admin, apiClients, email, lolfi, sql });
    await lolfi.ingest([{ candidates: [jeanCandidate], createdAt: '22/04/2026' }]);

    const ofJean = await agent.magistrats.listMagistratEmails({ path: { magistratId: jean }, throwOnError: true });
    const identified = await magistrats.identifyMagistrat({ body: { email }, client: site.http });

    expect({ identified: identified.data, jean: ofJean.data.items }).toEqual({
      identified: { magistrat: { id: jean }, status: 'ACTIVE' },
      jean: [{ attachedTo: null, email, source: 'LOLFI' }],
    });
  });
});
