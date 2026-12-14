import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { test } from '../fixtures.ts';

// the files of assets/news, published by the global setup
test.describe('News E2E', () => {
  test('should let a member read the news of its space, those of a day of Paris in one edition', async ({
    expect,
    member,
  }) => {
    const editions = await member.news.listNewsEditions({ throwOnError: true });

    expect(editions.data.items).toEqual([
      {
        previousEdition: null,
        publishedOn: { day: 2, month: 3, year: 2026 },
        sections: [
          {
            category: { id: 'FEATURE', label: 'Nouvelles fonctionnalités' },
            news: [
              {
                help: true,
                id: 'FON-1000001',
                route: '/aide/manuel',
                screenshot: {
                  alt: "Le manuel ouvert dans le centre d'aide",
                  url: expect.stringMatching(/^https?:\/\/[^/]+\/api\/news\/v1\/FON-1000001\/screenshot$/),
                },
                text: "Vous pouvez désormais **lire le manuel** depuis le centre d'aide.",
              },
            ],
          },
          {
            category: { id: 'FIX', label: 'Corrections' },
            news: [
              {
                help: false,
                id: 'FON-1000002',
                route: null,
                screenshot: null,
                text: 'Le tri des dossiers par **date** est rétabli.',
              },
            ],
          },
        ],
      },
    ]);
  });

  test('should let the secretariat read its editions page by page, newest first, each dated from the previous one', async ({
    agent,
    expect,
  }) => {
    const first = await agent.news.listNewsEditions({ query: { limit: 1 }, throwOnError: true });
    const second = await agent.news.listNewsEditions({ query: { limit: 1, page: 2 }, throwOnError: true });

    expect(first.data.totalCount).toBe(2);
    expect(
      [...first.data.items, ...second.data.items].map(({ previousEdition, publishedOn, sections }) => ({
        news: sections.flatMap(({ news }) => news.map(({ id }) => id)),
        previousEdition,
        publishedOn,
      })),
    ).toEqual([
      {
        news: ['FON-1000003'],
        previousEdition: { publishedOn: { day: 2, month: 3, year: 2026 } },
        publishedOn: { day: 10, month: 4, year: 2026 },
      },
      { news: ['FON-1000002'], previousEdition: null, publishedOn: { day: 2, month: 3, year: 2026 } },
    ]);
  });

  test('should let a member download the screenshot of a news of its space', async ({ expect, member }) => {
    const screenshot = await member.news.findNewsScreenshot({
      parseAs: 'arrayBuffer',
      path: { newsId: 'FON-1000001' },
      throwOnError: true,
    });

    expect(screenshot.response.headers.get('content-type')).toBe('image/png');
    expect(Buffer.from(screenshot.data as ArrayBuffer)).toEqual(
      await readFile(join(import.meta.dirname, '../../assets/news/FON-1000001.png')),
    );
  });

  test('should tell a member whose account predates the news that some are left to read', async ({
    expect,
    member,
    sql,
  }) => {
    await sql`
      update identity_and_access_context.users set created_at = '2026-01-01' where id = ${member['@user']!.id}
    `;

    const { data } = await member.auth.introspectSession({ throwOnError: true });

    expect(data.hasUnreadNews).toBe(true);
  });

  test('should remember that a member read the news of its space up to the latest publication', async ({
    expect,
    member,
    sql,
  }) => {
    const userId = member['@user']!.id;
    await sql`update identity_and_access_context.users set created_at = '2026-01-01' where id = ${userId}`;

    await member.news.readNews({ throwOnError: true });

    const { data } = await member.auth.introspectSession({ throwOnError: true });
    expect(data.hasUnreadNews).toBe(false);
    expect(
      await sql`select read_at::text as "readAt" from nominations_context.news_readings where user_id = ${userId}`,
    ).toEqual([{ readAt: '2026-03-02 16:00:00' }]);
  });

  test('should leave the news of a member unread when an admin opens them in its place', async ({
    expect,
    impersonate,
    member,
    sql,
  }) => {
    const userId = member['@user']!.id;
    await sql`update identity_and_access_context.users set created_at = '2026-01-01' where id = ${userId}`;
    const impersonator = await impersonate(member['@user']!);

    await impersonator.news.readNews({ throwOnError: true });

    const { data } = await member.auth.introspectSession({ throwOnError: true });
    expect(data.hasUnreadNews).toBe(true);
  });
});
