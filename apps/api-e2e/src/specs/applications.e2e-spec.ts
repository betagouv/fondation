import * as crypto from 'node:crypto';

import { test } from '../fixtures.ts';

test.describe('Applications E2E', () => {
  test('should list the applications of a post, the latest deposits first, withdrawn and changed ones dated', async ({
    agent,
    expect,
    knownMagistrat,
    publishedCall,
    sendApplication,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetCourts: ['TJ  GRASSE', 'CA  LYON'],
      type: 'SPECIFIC',
    });
    const zola = await knownMagistrat({ firstName: 'EMILE', lastName: 'ZOLA' });
    const abel = await knownMagistrat({ firstName: 'ANNE', lastName: 'ABEL' });
    const martin = await knownMagistrat({ firstName: 'CLAIRE', lastName: 'MARTIN' });
    const grasse = { callForApplications: { id: callId }, target: { id: 'TJ  GRASSE' } };
    const [changed, unverified, withdrawn] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];

    await sendApplication({
      ...grasse,
      applicationId: changed,
      magistrat: { id: zola.id },
      submittedAt: '2026-12-03T15:00:00+01:00',
    });
    await sendApplication({
      ...grasse,
      applicationId: changed,
      changedAt: '2026-12-05T18:42:00+01:00',
      magistrat: { id: zola.id },
      submittedAt: '2026-12-03T15:00:00+01:00',
    });
    // deposited earlier the same day, listed first by name
    await sendApplication({
      ...grasse,
      applicationId: unverified,
      magistrat: { id: abel.id },
      magistratStatus: 'UNVERIFIED',
      submittedAt: '2026-12-03T10:00:00+01:00',
    });
    await sendApplication({
      ...grasse,
      applicationId: withdrawn,
      magistrat: { id: martin.id },
      submittedAt: '2026-12-04T09:00:00+01:00',
    });
    await sendApplication({
      ...grasse,
      applicationId: withdrawn,
      changedAt: '2026-12-06T00:30:00+01:00',
      magistrat: { id: martin.id },
      status: 'WITHDRAWN',
      submittedAt: '2026-12-04T09:00:00+01:00',
    });
    await sendApplication({
      applicationId: crypto.randomUUID(),
      callForApplications: { id: callId },
      magistrat: { id: abel.id },
      target: { id: 'CA  LYON' },
    });

    const { data } = await agent.callsForApplications.listApplications({
      path: { callId },
      query: { postId: 'TJ  GRASSE' },
      throwOnError: true,
    });
    expect({ items: data.items, totalCount: data.totalCount }).toEqual({
      items: [
        {
          id: withdrawn,
          magistrat: { lolfiId: martin.externalId, name: 'MARTIN Claire' },
          magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
          modifiedOn: null,
          status: { id: 'INACTIVE', label: 'Inactif' },
          submittedOn: { day: 4, month: 12, year: 2026 },
          withdrawnOn: { day: 6, month: 12, year: 2026 },
        },
        {
          id: unverified,
          magistrat: { lolfiId: abel.externalId, name: 'ABEL Anne' },
          magistratStatus: { id: 'UNVERIFIED', label: 'Statut non vérifié' },
          modifiedOn: null,
          status: { id: 'ACTIVE', label: 'Actif' },
          submittedOn: { day: 3, month: 12, year: 2026 },
          withdrawnOn: null,
        },
        {
          id: changed,
          magistrat: { lolfiId: zola.externalId, name: 'ZOLA Emile' },
          magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
          modifiedOn: { day: 5, month: 12, year: 2026 },
          status: { id: 'ACTIVE', label: 'Actif' },
          submittedOn: { day: 3, month: 12, year: 2026 },
          withdrawnOn: null,
        },
      ],
      totalCount: 3,
    });
  });
});
