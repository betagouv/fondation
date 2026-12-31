import * as crypto from 'node:crypto';
import { Readable } from 'node:stream';

import type { Sql } from 'postgres';

import { sendAttachment, targetPoste, test, uniquePrecision } from '../fixtures.ts';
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

function recorded(sql: Sql, id: string) {
  return sql`
    select id from appels_a_candidatures_context.candidature_attachment where id = ${id}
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
      from appels_a_candidatures_context.candidature_attachment a join files_context.files f on f.id = a.file_id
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

test.describe('public candidatures routes', () => {
  test('should store a deposit with its poste, contacts, spouse, related magistrats and prior profession', async ({
    apiClients,
    expect,
    magistratId,
    publishedAppel,
    sql,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const candidatureId = crypto.randomUUID();

    const { response } = await applications.sendApplication({
      body: {
        attachment: null,
        callForApplications: { id: appelId },
        changedAt: '2026-12-05T18:42:00.123+01:00',
        contact: { email: ' prenom.nom@exemple.fr ', phone: '06 12 34 56 78' },
        magistrat: { id: magistratId },
        magistratStatus: 'VERIFIED',
        priorProfession: { endedOn: '2012-08-31', profession: 'Avocat', workplace: 'Paris' },
        relatedMagistrats: [
          { firstName: 'Claire', lastName: 'Martin', relationship: 'Sœur' },
          { firstName: 'Paul', lastName: 'Durand', relationship: 'Beau-frère' },
        ],
        spouse: { profession: 'Avocate', workplace: 'Lyon' },
        status: 'SUBMITTED',
        submittedAt: '2026-12-03T10:15:00+01:00',
        target: { id: 'TJ  GRASSE' },
      },
      client: site.http,
      path: { applicationId: candidatureId },
      throwOnError: true,
    });

    const stored = await sql`
      select appel_id, changed_at, contact_email, contact_phone, fonction, juridiction_id, magistrat_id, magistrat_status,
        prior_profession, prior_profession_ended_on, prior_workplace, spouse_profession, spouse_workplace, status,
        submitted_at
      from appels_a_candidatures_context.candidature where id = ${candidatureId}
    `;
    const related = await sql`
      select first_name, last_name, rank, relationship
      from appels_a_candidatures_context.candidature_related_magistrat where candidature_id = ${candidatureId}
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
          appel_id: appelId,
          changed_at: new Date('2026-12-05T17:42:00.123Z'),
          contact_email: 'prenom.nom@exemple.fr',
          contact_phone: '06 12 34 56 78',
          fonction: null,
          juridiction_id: 'TJ  GRASSE',
          magistrat_id: magistratId,
          magistrat_status: 'VERIFIED',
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

  test('should store a deposit on a general appel for the head of the open juridiction it names', async ({
    apiClients,
    expect,
    magistratId,
    publishedAppel,
    sql,
  }) => {
    const appelId = await publishedAppel({ deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'GENERAL' });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const candidatureId = crypto.randomUUID();

    await applications.sendApplication({
      body: {
        attachment: null,
        callForApplications: { id: appelId },
        changedAt: '2026-12-03T10:15:00+01:00',
        contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
        magistrat: { id: magistratId },
        magistratStatus: 'VERIFIED',
        priorProfession: null,
        relatedMagistrats: [],
        spouse: null,
        status: 'SUBMITTED',
        submittedAt: '2026-12-03T10:15:00+01:00',
        target: { id: 'CA  LYON' },
      },
      client: site.http,
      path: { applicationId: candidatureId },
      throwOnError: true,
    });

    const stored = await sql`
      select fonction, juridiction_id from appels_a_candidatures_context.candidature where id = ${candidatureId}
    `;
    expect(stored).toEqual([{ fonction: null, juridiction_id: 'CA  LYON' }]);
  });

  test('should store a deposit on an appel of the Cour de cassation for the poste it names with what the poste is', async ({
    apiClients,
    expect,
    magistratId,
    postesOf,
    publishedAppel,
    sql,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPostes: [targetPoste('CONSEILLER'), targetPoste('CONSEILLER', { precision, profiled: true })],
      type: 'CCASS',
    });
    const posteId = (await postesOf(appelId)).get('Conseiller (profilé)')!.id;
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const candidatureId = crypto.randomUUID();

    await applications.sendApplication({
      body: {
        attachment: null,
        callForApplications: { id: appelId },
        changedAt: '2026-12-03T10:15:00+01:00',
        contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
        magistrat: { id: magistratId },
        magistratStatus: 'VERIFIED',
        priorProfession: null,
        relatedMagistrats: [],
        spouse: null,
        status: 'SUBMITTED',
        submittedAt: '2026-12-03T10:15:00+01:00',
        target: { id: posteId },
      },
      client: site.http,
      path: { applicationId: candidatureId },
      throwOnError: true,
    });

    const stored = await sql`
      select fonction, juridiction_id, poste_chambre, poste_profiled, target_poste_id
      from appels_a_candidatures_context.candidature where id = ${candidatureId}
    `;
    expect(stored).toEqual([
      {
        fonction: 'CONSEILLER',
        juridiction_id: null,
        poste_chambre: null,
        poste_profiled: true,
        target_poste_id: posteId,
      },
    ]);
  });

  test('should replace a candidature with a change, not with an older sending that comes in after it', async ({
    apiClients,
    expect,
    magistratId,
    publishedAppel,
    sql,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const candidatureId = crypto.randomUUID();
    const send = (body: SendApplicationDto) =>
      applications.sendApplication({
        body,
        client: site.http,
        path: { applicationId: candidatureId },
        throwOnError: true,
      });
    const deposit: SendApplicationDto = {
      attachment: null,
      callForApplications: { id: appelId },
      changedAt: '2026-12-03T10:15:00+01:00',
      contact: { email: 'depot@exemple.fr', phone: '06 12 34 56 78' },
      magistrat: { id: magistratId },
      magistratStatus: 'VERIFIED',
      priorProfession: null,
      relatedMagistrats: [
        { firstName: 'Claire', lastName: 'Martin', relationship: 'Sœur' },
        { firstName: 'Paul', lastName: 'Durand', relationship: 'Beau-frère' },
      ],
      spouse: null,
      status: 'SUBMITTED',
      submittedAt: '2026-12-03T10:15:00+01:00',
      target: { id: 'TJ  GRASSE' },
    };

    await send(deposit);
    await send({
      ...deposit,
      changedAt: '2026-12-05T18:42:00.124+01:00',
      contact: { email: 'modification@exemple.fr', phone: '06 12 34 56 78' },
      relatedMagistrats: [{ firstName: 'Léa', lastName: 'Bernard', relationship: 'Cousine' }],
    });
    await send({
      ...deposit,
      changedAt: '2026-12-05T18:42:00.123+01:00',
      contact: { email: 'arrivee-en-retard@exemple.fr', phone: '06 12 34 56 78' },
    });

    const stored = await sql`
      select changed_at, contact_email from appels_a_candidatures_context.candidature where id = ${candidatureId}
    `;
    const related = await sql`
      select first_name, last_name, rank, relationship
      from appels_a_candidatures_context.candidature_related_magistrat where candidature_id = ${candidatureId}
    `;
    expect({ related, stored }).toEqual({
      related: [{ first_name: 'Léa', last_name: 'Bernard', rank: 0, relationship: 'Cousine' }],
      stored: [{ changed_at: new Date('2026-12-05T17:42:00.124Z'), contact_email: 'modification@exemple.fr' }],
    });
  });

  test('should store two candidatures citing the same attachment, kept once', async ({
    apiClients,
    baseUrl,
    expect,
    magistratId,
    publishedAppel,
    sql,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE', 'CA  LYON'],
      type: 'SPECIFIC',
    });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const attachmentId = crypto.randomUUID();
    const candidatureIds = [crypto.randomUUID(), crypto.randomUUID()] as const;
    const deposit: SendApplicationDto = {
      attachment: { id: attachmentId, name: 'Curriculum vitae.pdf' },
      callForApplications: { id: appelId },
      changedAt: '2026-12-03T10:15:00+01:00',
      contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
      magistrat: { id: magistratId },
      magistratStatus: 'VERIFIED',
      priorProfession: null,
      relatedMagistrats: [],
      spouse: null,
      status: 'SUBMITTED',
      submittedAt: '2026-12-03T10:15:00+01:00',
      target: { id: 'TJ  GRASSE' },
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
        path: { applicationId: candidatureIds[0] },
      }),
      await applications.sendApplication({
        body: { ...deposit, target: { id: 'CA  LYON' } },
        client: site.http,
        path: { applicationId: candidatureIds[1] },
      }),
    ];

    const cited = await sql`
      select attachment_id, attachment_name from appels_a_candidatures_context.candidature
      where id in ${sql(candidatureIds)}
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

  test('should refuse a candidature citing an attachment Fondation has not received', async ({
    apiClients,
    expect,
    magistratId,
    publishedAppel,
    sql,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const candidatureId = crypto.randomUUID();

    const { error, response } = await applications.sendApplication({
      body: {
        attachment: { id: crypto.randomUUID(), name: 'Curriculum vitae.pdf' },
        callForApplications: { id: appelId },
        changedAt: '2026-12-03T10:15:00+01:00',
        contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
        magistrat: { id: magistratId },
        magistratStatus: 'VERIFIED',
        priorProfession: null,
        relatedMagistrats: [],
        spouse: null,
        status: 'SUBMITTED',
        submittedAt: '2026-12-03T10:15:00+01:00',
        target: { id: 'TJ  GRASSE' },
      },
      client: site.http,
      path: { applicationId: candidatureId },
    });

    const stored = await sql`select id from appels_a_candidatures_context.candidature where id = ${candidatureId}`;
    expect({ error, status: response?.status, stored }).toEqual({
      error: expect.objectContaining({ error: 'MISSING_ATTACHMENT' }),
      status: 409,
      stored: [],
    });
  });

  test('should withdraw a candidature after the deadline of its appel, dated by its withdrawal', async ({
    apiClients,
    expect,
    magistratId,
    publishedAppel,
    sql,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2020-01-31',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const candidatureId = crypto.randomUUID();
    const send = (body: SendApplicationDto) =>
      applications.sendApplication({
        body,
        client: site.http,
        path: { applicationId: candidatureId },
        throwOnError: true,
      });
    const deposit: SendApplicationDto = {
      attachment: null,
      callForApplications: { id: appelId },
      changedAt: '2020-01-10T10:15:00+01:00',
      contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
      magistrat: { id: magistratId },
      magistratStatus: 'VERIFIED',
      priorProfession: null,
      relatedMagistrats: [],
      spouse: null,
      status: 'SUBMITTED',
      submittedAt: '2020-01-10T10:15:00+01:00',
      target: { id: 'TJ  GRASSE' },
    };
    const withdrawnAt = new Date();

    await send(deposit);
    await send({ ...deposit, changedAt: withdrawnAt.toISOString(), status: 'WITHDRAWN' });

    const stored = await sql`
      select changed_at, status from appels_a_candidatures_context.candidature where id = ${candidatureId}
    `;
    expect(stored).toEqual([{ changed_at: withdrawnAt, status: 'WITHDRAWN' }]);
  });

  test('should refuse the withdrawal of a candidature its magistrat was nominated after depositing', async ({
    apiClients,
    expect,
    knownMagistrats,
    publishedAppel,
    sql,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const [nominated] = await knownMagistrats({ firstName: 'EMILE', lastName: 'ZOLA', nominationDate: '05/12/2026' });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const candidatureId = crypto.randomUUID();
    const send = (body: SendApplicationDto) =>
      applications.sendApplication({ body, client: site.http, path: { applicationId: candidatureId } });
    const deposit: SendApplicationDto = {
      attachment: null,
      callForApplications: { id: appelId },
      changedAt: '2026-12-03T10:15:00+01:00',
      contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
      magistrat: { id: nominated.id },
      magistratStatus: 'VERIFIED',
      priorProfession: null,
      relatedMagistrats: [],
      spouse: null,
      status: 'SUBMITTED',
      submittedAt: '2026-12-03T10:15:00+01:00',
      target: { id: 'TJ  GRASSE' },
    };

    await send(deposit);
    const { error, response } = await send({ ...deposit, changedAt: '2026-12-06T09:00:00+01:00', status: 'WITHDRAWN' });

    const stored = await sql`select status from appels_a_candidatures_context.candidature where id = ${candidatureId}`;
    expect({ error, status: response?.status, stored }).toEqual({
      error: expect.objectContaining({ error: 'APPLICATION_CLOSED' }),
      status: 409,
      stored: [{ status: 'SUBMITTED' }],
    });
  });

  test('should withdraw a candidature deposited after the nomination of its magistrat', async ({
    apiClients,
    expect,
    knownMagistrats,
    publishedAppel,
    sql,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const [nominated] = await knownMagistrats({ firstName: 'EMILE', lastName: 'ZOLA', nominationDate: '05/12/2026' });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const candidatureId = crypto.randomUUID();
    const send = (body: SendApplicationDto) =>
      applications.sendApplication({
        body,
        client: site.http,
        path: { applicationId: candidatureId },
        throwOnError: true,
      });
    const deposit: SendApplicationDto = {
      attachment: null,
      callForApplications: { id: appelId },
      changedAt: '2026-12-06T10:15:00+01:00',
      contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
      magistrat: { id: nominated.id },
      magistratStatus: 'VERIFIED',
      priorProfession: null,
      relatedMagistrats: [],
      spouse: null,
      status: 'SUBMITTED',
      submittedAt: '2026-12-06T10:15:00+01:00',
      target: { id: 'TJ  GRASSE' },
    };

    await send(deposit);
    await send({ ...deposit, changedAt: '2026-12-06T18:00:00+01:00', status: 'WITHDRAWN' });

    const stored = await sql`select status from appels_a_candidatures_context.candidature where id = ${candidatureId}`;
    expect(stored).toEqual([{ status: 'WITHDRAWN' }]);
  });

  test('should withdraw a candidature citing an attachment Fondation has not received, keeping its own', async ({
    apiClients,
    baseUrl,
    expect,
    magistratId,
    publishedAppel,
    sql,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const candidatureId = crypto.randomUUID();
    const attachmentId = crypto.randomUUID();
    const send = (body: SendApplicationDto) =>
      applications.sendApplication({
        body,
        client: site.http,
        path: { applicationId: candidatureId },
        throwOnError: true,
      });
    const deposit: SendApplicationDto = {
      attachment: { id: attachmentId, name: 'Curriculum vitae.pdf' },
      callForApplications: { id: appelId },
      changedAt: '2026-12-03T10:15:00+01:00',
      contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
      magistrat: { id: magistratId },
      magistratStatus: 'VERIFIED',
      priorProfession: null,
      relatedMagistrats: [],
      spouse: null,
      status: 'SUBMITTED',
      submittedAt: '2026-12-03T10:15:00+01:00',
      target: { id: 'TJ  GRASSE' },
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
      attachment: { id: crypto.randomUUID(), name: 'Lettre de motivation.pdf' },
      changedAt: '2026-12-04T09:00:00+01:00',
      status: 'WITHDRAWN',
    });

    const stored = await sql`
      select attachment_id, attachment_name, status from appels_a_candidatures_context.candidature where id = ${candidatureId}
    `;
    expect({ status: response.status, stored }).toEqual({
      status: 204,
      stored: [{ attachment_id: attachmentId, attachment_name: 'Curriculum vitae.pdf', status: 'WITHDRAWN' }],
    });
  });
});

test.describe('purge of the unused files', () => {
  test('should delete an attachment no candidature cites 7 days after its reception, and keep the others', async ({
    apiClients,
    baseUrl,
    expect,
    magistratId,
    publishedAppel,
    sql,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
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
        attachment: { id: cited, name: 'Curriculum vitae.pdf' },
        callForApplications: { id: appelId },
        changedAt: '2026-12-03T10:15:00+01:00',
        contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
        magistrat: { id: magistratId },
        magistratStatus: 'VERIFIED',
        priorProfession: null,
        relatedMagistrats: [],
        spouse: null,
        status: 'SUBMITTED',
        submittedAt: '2026-12-03T10:15:00+01:00',
        target: { id: 'TJ  GRASSE' },
      },
      client: site.http,
      path: { applicationId: crypto.randomUUID() },
    });
    // past the day during which the purge keeps any new file, attached or not
    await sql`
      update files_context.files f set created_at = now() - interval '8 days'
      from appels_a_candidatures_context.candidature_attachment a
      where a.file_id = f.id and a.id in ${sql(ids)}
    `;
    await sql`
      update appels_a_candidatures_context.candidature_attachment
      set received_at = now() - case when id = ${recent} then interval '6 days' else interval '8 days' end
      where id in ${sql(ids)}
    `;
    const paths = await sql<{ id: string; path: string[] }[]>`
      select a.id, f.path
      from appels_a_candidatures_context.candidature_attachment a join files_context.files f on f.id = a.file_id
      where a.id in ${sql(ids)}
    `;

    await runCli('delete-unused-files', '--delete');

    const attachments = await sql<{ id: string }[]>`
      select id from appels_a_candidatures_context.candidature_attachment where id in ${sql(ids)}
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
