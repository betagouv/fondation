import * as crypto from 'node:crypto';
import { Readable } from 'node:stream';

import type { Sql } from 'postgres';

import { sendAttachment, test } from '../fixtures.ts';
import { applications } from '../generated/api/sdk.ts';
import type { SendApplicationDto } from '../generated/api/types.ts';
import { runCli } from '../utils/cli.ts';
import { objectKeys } from '../utils/storage.ts';

const ATTACHMENTS = 'applications/attachments/';

function makePdf(size: number): Buffer {
  return Buffer.concat([Buffer.from('%PDF-1.7\n'), crypto.randomBytes(size)]);
}

// 100 MiB and 1 byte, one MiB at a time: never whole in memory
async function* tooLargePdf() {
  const mebibyte = Buffer.alloc(1_024 * 1_024);
  mebibyte.write('%PDF-1.7\n');
  for (let i = 0; i < 100; i++) yield mebibyte;
  yield Buffer.alloc(1);
}

// the attachment and its file, which a refusal leaves out of the database
function recorded(sql: Sql, id: string) {
  return sql`
    select id from nominations_context.application_attachment where id = ${id}
    union all
    select id from files_context.files where name like ${`${id}.%`}
  `;
}

test.describe('public attachments routes', () => {
  test('should keep the attachment the site sends in the storage', async ({ apiClients, baseUrl, expect, sql }) => {
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const id = crypto.randomUUID();
    const body = makePdf(3 * 1_024 * 1_024);

    const response = await sendAttachment({ baseUrl, body, id, token: site.token, type: 'application/pdf' });

    const stored = await sql<{ file_id: string; name: string; path: string[]; size_in_bytes: number }[]>`
      select a.file_id, f.name, f.path, f.size_in_bytes
      from nominations_context.application_attachment a join files_context.files f on f.id = a.file_id
      where a.id = ${id}
    `;
    const fileId = stored[0]?.file_id;
    const { objects } = await objectKeys('applications/attachments/');
    expect({
      cache: response.headers.get('cache-control'),
      inStorage: objects.includes(`applications/attachments/${fileId}.pdf`),
      status: response.status,
      stored,
    }).toEqual({
      cache: 'no-store',
      inStorage: true,
      status: 204,
      stored: [
        {
          file_id: fileId,
          name: `${id}.pdf`,
          path: ['applications', 'attachments', `${fileId}.pdf`],
          size_in_bytes: body.byteLength,
        },
      ],
    });
  });

  test('should keep an attachment sent again once, without its new content', async ({
    apiClients,
    baseUrl,
    expect,
    sql,
  }) => {
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const id = crypto.randomUUID();
    const send = (body: Buffer) => sendAttachment({ baseUrl, body, id, token: site.token, type: 'application/pdf' });

    await send(makePdf(1_024));
    const response = await send(makePdf(2_048));

    const files = await sql`select size_in_bytes from files_context.files where name = ${`${id}.pdf`}`;
    expect({ files, status: response.status }).toEqual({
      files: [{ size_in_bytes: 1_024 + 9 }],
      status: 204,
    });
  });

  test('should refuse a file over 100 MiB sent in chunks, leaving nothing in the storage', async ({
    apiClients,
    baseUrl,
    expect,
    sql,
  }) => {
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const id = crypto.randomUUID();
    const before = await objectKeys(ATTACHMENTS);

    const response = await sendAttachment({
      baseUrl,
      body: Readable.toWeb(Readable.from(tooLargePdf())) as ReadableStream,
      id,
      token: site.token,
      type: 'application/pdf',
    });

    expect({
      body: await response.json(),
      recorded: await recorded(sql, id),
      status: response.status,
      storage: await objectKeys(ATTACHMENTS),
    }).toEqual({
      body: expect.objectContaining({ error: 'FILE_TOO_LARGE' }),
      recorded: [],
      status: 413,
      storage: before,
    });
  });

  test('should refuse a file of another format', async ({ apiClients, baseUrl, expect, sql }) => {
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const id = crypto.randomUUID();
    const before = await objectKeys(ATTACHMENTS);

    const response = await sendAttachment({
      baseUrl,
      body: Buffer.from('89504e470d0a1a0a', 'hex'),
      id,
      token: site.token,
      type: 'image/png',
    });

    expect({
      body: await response.json(),
      recorded: await recorded(sql, id),
      status: response.status,
      storage: await objectKeys(ATTACHMENTS),
    }).toEqual({
      body: expect.objectContaining({ error: 'UNSUPPORTED_FORMAT' }),
      recorded: [],
      status: 415,
      storage: before,
    });
  });

  test('should refuse a file that does not start as the format it names', async ({
    apiClients,
    baseUrl,
    expect,
    sql,
  }) => {
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const id = crypto.randomUUID();
    const before = await objectKeys(ATTACHMENTS);

    const response = await sendAttachment({
      baseUrl,
      body: Buffer.concat([Buffer.from('504b0304', 'hex'), crypto.randomBytes(1_024)]),
      id,
      token: site.token,
      type: 'application/pdf',
    });

    expect({
      body: await response.json(),
      recorded: await recorded(sql, id),
      status: response.status,
      storage: await objectKeys(ATTACHMENTS),
    }).toEqual({
      body: expect.objectContaining({ error: 'UNSUPPORTED_FORMAT' }),
      recorded: [],
      status: 415,
      storage: before,
    });
  });
});

test.describe('public applications routes', () => {
  test('should store a deposit with its post, contacts, spouse, related magistrats and prior profession', async ({
    apiClients,
    expect,
    magistratId,
    publishedCall,
    sql,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetCourts: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const applicationId = crypto.randomUUID();

    const { response } = await applications.sendApplication({
      body: {
        callForApplications: { id: callId },
        magistrat: { id: magistratId },
        target: { id: 'TJ  GRASSE' },
        status: 'SUBMITTED',
        submittedAt: '2026-12-03T10:15:00+01:00',
        changedAt: '2026-12-05T18:42:00.123+01:00',
        magistratStatus: 'VERIFIED',
        contact: { email: ' prenom.nom@exemple.fr ', phone: '06 12 34 56 78' },
        spouse: { profession: 'Avocate', workplace: 'Lyon' },
        relatedMagistrats: [
          { lastName: 'Martin', firstName: 'Claire', relationship: 'Sœur' },
          { lastName: 'Durand', firstName: 'Paul', relationship: 'Beau-frère' },
        ],
        priorProfession: { profession: 'Avocat', workplace: 'Paris', endedOn: '2012-08-31' },
        attachment: null,
      },
      client: site.http,
      path: { applicationId },
      throwOnError: true,
    });

    const stored = await sql`
      select call_id, changed_at, contact_email, contact_phone, court_id, magistrat_id, magistrat_status, position,
        prior_profession, prior_profession_ended_on, prior_workplace, spouse_profession, spouse_workplace, status,
        submitted_at
      from nominations_context.application where id = ${applicationId}
    `;
    const related = await sql`
      select first_name, last_name, rank, relationship
      from nominations_context.application_related_magistrat where application_id = ${applicationId}
      order by rank
    `;
    expect({
      cache: response.headers.get('cache-control'),
      related,
      status: response.status,
      stored,
    }).toEqual({
      cache: 'no-store',
      related: [
        { first_name: 'Claire', last_name: 'Martin', rank: 0, relationship: 'Sœur' },
        { first_name: 'Paul', last_name: 'Durand', rank: 1, relationship: 'Beau-frère' },
      ],
      status: 204,
      stored: [
        {
          call_id: callId,
          changed_at: new Date('2026-12-05T17:42:00.123Z'),
          contact_email: 'prenom.nom@exemple.fr',
          contact_phone: '06 12 34 56 78',
          court_id: 'TJ  GRASSE',
          magistrat_id: magistratId,
          magistrat_status: 'VERIFIED',
          position: null,
          prior_profession: 'Avocat',
          prior_profession_ended_on: new Date('2012-08-31'),
          prior_workplace: 'Paris',
          spouse_profession: 'Avocate',
          spouse_workplace: 'Lyon',
          status: 'SUBMITTED',
          submitted_at: new Date('2026-12-03T09:15:00Z'),
        },
      ],
    });
  });

  test('should store a deposit on a general call for the head of the open court it names', async ({
    apiClients,
    expect,
    magistratId,
    publishedCall,
    sql,
  }) => {
    const callId = await publishedCall({ deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'GENERAL' });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const applicationId = crypto.randomUUID();

    await applications.sendApplication({
      body: {
        callForApplications: { id: callId },
        magistrat: { id: magistratId },
        target: { id: 'CA  LYON' },
        status: 'SUBMITTED',
        submittedAt: '2026-12-03T10:15:00+01:00',
        changedAt: '2026-12-03T10:15:00+01:00',
        magistratStatus: 'VERIFIED',
        contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
        spouse: null,
        relatedMagistrats: [],
        priorProfession: null,
        attachment: null,
      },
      client: site.http,
      path: { applicationId },
      throwOnError: true,
    });

    const stored = await sql`
      select court_id, position from nominations_context.application where id = ${applicationId}
    `;
    expect(stored).toEqual([{ court_id: 'CA  LYON', position: null }]);
  });

  test('should store a deposit on a call of the Cour de cassation for the position it names', async ({
    apiClients,
    expect,
    magistratId,
    publishedCall,
    sql,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPositions: ['COUNSELLOR', 'FIRST_PRESIDENT'],
      type: 'CCASS',
    });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const applicationId = crypto.randomUUID();

    await applications.sendApplication({
      body: {
        callForApplications: { id: callId },
        magistrat: { id: magistratId },
        target: { id: 'COUNSELLOR' },
        status: 'SUBMITTED',
        submittedAt: '2026-12-03T10:15:00+01:00',
        changedAt: '2026-12-03T10:15:00+01:00',
        magistratStatus: 'VERIFIED',
        contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
        spouse: null,
        relatedMagistrats: [],
        priorProfession: null,
        attachment: null,
      },
      client: site.http,
      path: { applicationId },
      throwOnError: true,
    });

    const stored = await sql`
      select court_id, position from nominations_context.application where id = ${applicationId}
    `;
    expect(stored).toEqual([{ court_id: null, position: 'COUNSELLOR' }]);
  });

  test('should replace an application with a change, not with an older sending that comes in after it', async ({
    apiClients,
    expect,
    magistratId,
    publishedCall,
    sql,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetCourts: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const applicationId = crypto.randomUUID();
    const send = (body: SendApplicationDto) =>
      applications.sendApplication({ body, client: site.http, path: { applicationId }, throwOnError: true });
    const deposit: SendApplicationDto = {
      callForApplications: { id: callId },
      magistrat: { id: magistratId },
      target: { id: 'TJ  GRASSE' },
      status: 'SUBMITTED',
      submittedAt: '2026-12-03T10:15:00+01:00',
      changedAt: '2026-12-03T10:15:00+01:00',
      magistratStatus: 'VERIFIED',
      contact: { email: 'depot@exemple.fr', phone: '06 12 34 56 78' },
      spouse: null,
      relatedMagistrats: [
        { lastName: 'Martin', firstName: 'Claire', relationship: 'Sœur' },
        { lastName: 'Durand', firstName: 'Paul', relationship: 'Beau-frère' },
      ],
      priorProfession: null,
      attachment: null,
    };

    await send(deposit);
    await send({
      ...deposit,
      changedAt: '2026-12-05T18:42:00.124+01:00',
      contact: { email: 'modification@exemple.fr', phone: '06 12 34 56 78' },
      relatedMagistrats: [{ lastName: 'Bernard', firstName: 'Léa', relationship: 'Cousine' }],
    });
    await send({
      ...deposit,
      changedAt: '2026-12-05T18:42:00.123+01:00',
      contact: { email: 'arrivee-en-retard@exemple.fr', phone: '06 12 34 56 78' },
    });

    const stored = await sql`
      select changed_at, contact_email from nominations_context.application where id = ${applicationId}
    `;
    const related = await sql`
      select first_name, last_name, rank, relationship
      from nominations_context.application_related_magistrat where application_id = ${applicationId}
    `;
    expect({ related, stored }).toEqual({
      related: [{ first_name: 'Léa', last_name: 'Bernard', rank: 0, relationship: 'Cousine' }],
      stored: [{ changed_at: new Date('2026-12-05T17:42:00.124Z'), contact_email: 'modification@exemple.fr' }],
    });
  });

  test('should keep the date of the first deposit when a later sending carries another one', async ({
    apiClients,
    expect,
    magistratId,
    publishedCall,
    sql,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetCourts: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const applicationId = crypto.randomUUID();
    const send = (body: SendApplicationDto) =>
      applications.sendApplication({ body, client: site.http, path: { applicationId }, throwOnError: true });
    const deposit: SendApplicationDto = {
      callForApplications: { id: callId },
      magistrat: { id: magistratId },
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

    await send(deposit);
    await send({ ...deposit, submittedAt: '2026-12-05T18:42:00+01:00', changedAt: '2026-12-05T18:42:00+01:00' });

    const stored = await sql`select submitted_at from nominations_context.application where id = ${applicationId}`;
    expect(stored).toEqual([{ submitted_at: new Date('2026-12-03T09:15:00Z') }]);
  });

  test('should store two applications citing the same attachment, kept once', async ({
    apiClients,
    baseUrl,
    expect,
    magistratId,
    publishedCall,
    sql,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetCourts: ['TJ  GRASSE', 'CA  LYON'],
      type: 'SPECIFIC',
    });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const attachmentId = crypto.randomUUID();
    const applicationIds = [crypto.randomUUID(), crypto.randomUUID()] as const;
    const deposit: SendApplicationDto = {
      callForApplications: { id: callId },
      magistrat: { id: magistratId },
      target: { id: 'TJ  GRASSE' },
      status: 'SUBMITTED',
      submittedAt: '2026-12-03T10:15:00+01:00',
      changedAt: '2026-12-03T10:15:00+01:00',
      magistratStatus: 'VERIFIED',
      contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
      spouse: null,
      relatedMagistrats: [],
      priorProfession: null,
      attachment: { id: attachmentId, name: 'Curriculum vitae.pdf' },
    };

    await sendAttachment({
      baseUrl,
      body: makePdf(1_024),
      id: attachmentId,
      token: site.token,
      type: 'application/pdf',
    });
    const responses = [
      await applications.sendApplication({
        body: deposit,
        client: site.http,
        path: { applicationId: applicationIds[0] },
      }),
      await applications.sendApplication({
        body: { ...deposit, target: { id: 'CA  LYON' } },
        client: site.http,
        path: { applicationId: applicationIds[1] },
      }),
    ];

    const cited = await sql`
      select attachment_id, attachment_name from nominations_context.application
      where id in ${sql(applicationIds)}
    `;
    const files = await sql`select id from files_context.files where name = ${`${attachmentId}.pdf`}`;
    expect({ cited, files: files.length, statuses: responses.map(({ response }) => response?.status) }).toEqual({
      cited: [
        { attachment_id: attachmentId, attachment_name: 'Curriculum vitae.pdf' },
        { attachment_id: attachmentId, attachment_name: 'Curriculum vitae.pdf' },
      ],
      files: 1,
      statuses: [204, 204],
    });
  });

  test('should refuse an application citing an attachment Fondation has not received', async ({
    apiClients,
    expect,
    magistratId,
    publishedCall,
    sql,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetCourts: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const applicationId = crypto.randomUUID();

    const { error, response } = await applications.sendApplication({
      body: {
        callForApplications: { id: callId },
        magistrat: { id: magistratId },
        target: { id: 'TJ  GRASSE' },
        status: 'SUBMITTED',
        submittedAt: '2026-12-03T10:15:00+01:00',
        changedAt: '2026-12-03T10:15:00+01:00',
        magistratStatus: 'VERIFIED',
        contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
        spouse: null,
        relatedMagistrats: [],
        priorProfession: null,
        attachment: { id: crypto.randomUUID(), name: 'Curriculum vitae.pdf' },
      },
      client: site.http,
      path: { applicationId },
    });

    const stored = await sql`select id from nominations_context.application where id = ${applicationId}`;
    expect({ error, status: response?.status, stored }).toEqual({
      error: expect.objectContaining({ error: 'MISSING_ATTACHMENT' }),
      status: 409,
      stored: [],
    });
  });

  test('should withdraw an application after the deadline of its call, dated by its withdrawal', async ({
    apiClients,
    expect,
    magistratId,
    publishedCall,
    sql,
  }) => {
    const callId = await publishedCall({
      deadline: '2020-01-31',
      publishedOn: '2020-01-06',
      targetCourts: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const applicationId = crypto.randomUUID();
    const send = (body: SendApplicationDto) =>
      applications.sendApplication({ body, client: site.http, path: { applicationId }, throwOnError: true });
    const deposit: SendApplicationDto = {
      callForApplications: { id: callId },
      magistrat: { id: magistratId },
      target: { id: 'TJ  GRASSE' },
      status: 'SUBMITTED',
      submittedAt: '2020-01-10T10:15:00+01:00',
      changedAt: '2020-01-10T10:15:00+01:00',
      magistratStatus: 'VERIFIED',
      contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
      spouse: null,
      relatedMagistrats: [],
      priorProfession: null,
      attachment: null,
    };
    const withdrawnAt = new Date();

    await send(deposit);
    await send({ ...deposit, status: 'WITHDRAWN', changedAt: withdrawnAt.toISOString() });

    const stored = await sql`
      select changed_at, status from nominations_context.application where id = ${applicationId}
    `;
    expect(stored).toEqual([{ changed_at: withdrawnAt, status: 'WITHDRAWN' }]);
  });

  test('should refuse the withdrawal of an application its magistrat was nominated after depositing', async ({
    apiClients,
    expect,
    knownMagistrats,
    publishedCall,
    sql,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetCourts: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const [nominated] = await knownMagistrats({ firstName: 'EMILE', lastName: 'ZOLA', nominationDate: '10/12/2026' });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const applicationId = crypto.randomUUID();
    const send = (body: SendApplicationDto) =>
      applications.sendApplication({ body, client: site.http, path: { applicationId } });
    const deposit: SendApplicationDto = {
      callForApplications: { id: callId },
      magistrat: { id: nominated.id },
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

    await send(deposit);
    const { error, response } = await send({ ...deposit, status: 'WITHDRAWN', changedAt: '2026-12-12T09:00:00+01:00' });

    const stored = await sql`select status from nominations_context.application where id = ${applicationId}`;
    expect({ error, status: response?.status, stored }).toEqual({
      error: expect.objectContaining({ error: 'APPLICATION_CLOSED' }),
      status: 409,
      stored: [{ status: 'SUBMITTED' }],
    });
  });

  test('should withdraw an application deposited after the nomination of its magistrat', async ({
    apiClients,
    expect,
    knownMagistrats,
    publishedCall,
    sql,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetCourts: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const [nominated] = await knownMagistrats({ firstName: 'EMILE', lastName: 'ZOLA', nominationDate: '10/12/2026' });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const applicationId = crypto.randomUUID();
    const send = (body: SendApplicationDto) =>
      applications.sendApplication({ body, client: site.http, path: { applicationId }, throwOnError: true });
    const deposit: SendApplicationDto = {
      callForApplications: { id: callId },
      magistrat: { id: nominated.id },
      target: { id: 'TJ  GRASSE' },
      status: 'SUBMITTED',
      submittedAt: '2026-12-11T10:15:00+01:00',
      changedAt: '2026-12-11T10:15:00+01:00',
      magistratStatus: 'VERIFIED',
      contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
      spouse: null,
      relatedMagistrats: [],
      priorProfession: null,
      attachment: null,
    };

    await send(deposit);
    await send({ ...deposit, status: 'WITHDRAWN', changedAt: '2026-12-12T09:00:00+01:00' });

    const stored = await sql`select status from nominations_context.application where id = ${applicationId}`;
    expect(stored).toEqual([{ status: 'WITHDRAWN' }]);
  });

  test('should withdraw an application citing an attachment Fondation has not received, keeping its own', async ({
    apiClients,
    baseUrl,
    expect,
    magistratId,
    publishedCall,
    sql,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetCourts: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const applicationId = crypto.randomUUID();
    const attachmentId = crypto.randomUUID();
    const send = (body: SendApplicationDto) =>
      applications.sendApplication({ body, client: site.http, path: { applicationId }, throwOnError: true });
    const deposit: SendApplicationDto = {
      callForApplications: { id: callId },
      magistrat: { id: magistratId },
      target: { id: 'TJ  GRASSE' },
      status: 'SUBMITTED',
      submittedAt: '2026-12-03T10:15:00+01:00',
      changedAt: '2026-12-03T10:15:00+01:00',
      magistratStatus: 'VERIFIED',
      contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
      spouse: null,
      relatedMagistrats: [],
      priorProfession: null,
      attachment: { id: attachmentId, name: 'Curriculum vitae.pdf' },
    };

    await sendAttachment({
      baseUrl,
      body: makePdf(1_024),
      id: attachmentId,
      token: site.token,
      type: 'application/pdf',
    });
    await send(deposit);
    const { response } = await send({
      ...deposit,
      status: 'WITHDRAWN',
      changedAt: '2026-12-04T09:00:00+01:00',
      attachment: { id: crypto.randomUUID(), name: 'Lettre de motivation.pdf' },
    });

    const stored = await sql`
      select attachment_id, attachment_name, status from nominations_context.application where id = ${applicationId}
    `;
    expect({ status: response.status, stored }).toEqual({
      status: 204,
      stored: [{ attachment_id: attachmentId, attachment_name: 'Curriculum vitae.pdf', status: 'WITHDRAWN' }],
    });
  });
});

test.describe('purge of the unused files', () => {
  test('should delete an attachment no application cites 7 days after its reception, and keep the others', async ({
    apiClients,
    baseUrl,
    expect,
    magistratId,
    publishedCall,
    sql,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetCourts: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const uncited = crypto.randomUUID();
    const cited = crypto.randomUUID();
    const recent = crypto.randomUUID();
    const ids = [uncited, cited, recent];

    for (const id of ids) {
      await sendAttachment({ baseUrl, body: makePdf(1_024), id, token: site.token, type: 'application/pdf' });
    }
    await applications.sendApplication({
      body: {
        callForApplications: { id: callId },
        magistrat: { id: magistratId },
        target: { id: 'TJ  GRASSE' },
        status: 'SUBMITTED',
        submittedAt: '2026-12-03T10:15:00+01:00',
        changedAt: '2026-12-03T10:15:00+01:00',
        magistratStatus: 'VERIFIED',
        contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
        spouse: null,
        relatedMagistrats: [],
        priorProfession: null,
        attachment: { id: cited, name: 'Curriculum vitae.pdf' },
      },
      client: site.http,
      path: { applicationId: crypto.randomUUID() },
    });
    // past the day during which the purge keeps any new file, attached or not
    await sql`
      update files_context.files f set created_at = now() - interval '8 days'
      from nominations_context.application_attachment a
      where a.file_id = f.id and a.id in ${sql(ids)}
    `;
    await sql`
      update nominations_context.application_attachment
      set received_at = now() - case when id = ${recent} then interval '6 days' else interval '8 days' end
      where id in ${sql(ids)}
    `;
    const paths = await sql<{ id: string; path: string[] }[]>`
      select a.id, f.path
      from nominations_context.application_attachment a join files_context.files f on f.id = a.file_id
      where a.id in ${sql(ids)}
    `;

    await runCli('delete-unused-files', '--delete');

    const attachments = await sql<{ id: string }[]>`
      select id from nominations_context.application_attachment where id in ${sql(ids)}
    `;
    const files = await sql<{ name: string }[]>`
      select name from files_context.files where name in ${sql(ids.map((id) => `${id}.pdf`))}
    `;
    const { objects } = await objectKeys(ATTACHMENTS);
    expect({
      attachments: attachments.map(({ id }) => id).toSorted(),
      files: files.map(({ name }) => name).toSorted(),
      inStorage: paths
        .filter(({ path }) => objects.includes(path.join('/')))
        .map(({ id }) => id)
        .toSorted(),
    }).toEqual({
      attachments: [cited, recent].toSorted(),
      files: [`${cited}.pdf`, `${recent}.pdf`].toSorted(),
      inStorage: [cited, recent].toSorted(),
    });
  });
});
