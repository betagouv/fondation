import * as crypto from 'node:crypto';

import { test } from '../fixtures.ts';
import { applications } from '../generated/api/sdk.ts';
import type { SendApplicationDto } from '../generated/api/types.ts';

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
});
