import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { test } from '../fixtures.ts';

// the files of assets/news, published by the global setup
test.describe('News E2E', () => {
  test('should let a membre read the news of its space, those of a day of Paris in one edition', async ({
    expect,
    membre,
  }) => {
    const editions = await membre.news.listNewsEditions({ throwOnError: true });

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

  test('should let a membre download the screenshot of a news of its space', async ({ expect, membre }) => {
    const screenshot = await membre.news.findNewsScreenshot({
      parseAs: 'arrayBuffer',
      path: { newsId: 'FON-1000001' },
      throwOnError: true,
    });

    expect(screenshot.response.headers.get('content-type')).toBe('image/png');
    expect(Buffer.from(screenshot.data as ArrayBuffer)).toEqual(
      await readFile(join(import.meta.dirname, '../../assets/news/FON-1000001.png')),
    );
  });

  test('should tell a membre whose account predates the news that some are left to read', async ({
    expect,
    membre,
    sql,
  }) => {
    await sql`
      update identity_and_access_context.users set created_at = '2026-01-01' where id = ${membre['@user']!.id}
    `;

    const { data } = await membre.auth.introspectSession({ throwOnError: true });

    expect(data.hasUnreadNews).toBe(true);
  });

  test('should remember that a membre read the news of its space up to the latest publication', async ({
    expect,
    membre,
    sql,
  }) => {
    const userId = membre['@user']!.id;
    await sql`update identity_and_access_context.users set created_at = '2026-01-01' where id = ${userId}`;

    await membre.news.readNews({ throwOnError: true });

    const { data } = await membre.auth.introspectSession({ throwOnError: true });
    expect(data.hasUnreadNews).toBe(false);
    expect(
      await sql`select read_at::text as "readAt" from nominations_context.news_readings where user_id = ${userId}`,
    ).toEqual([{ readAt: '2026-03-02 16:00:00' }]);
  });

  test('should leave the news of a membre unread when an admin opens them in its place', async ({
    expect,
    impersonate,
    membre,
    sql,
  }) => {
    const userId = membre['@user']!.id;
    await sql`update identity_and_access_context.users set created_at = '2026-01-01' where id = ${userId}`;
    const impersonator = await impersonate(membre['@user']!);

    await impersonator.news.readNews({ throwOnError: true });

    const { data } = await membre.auth.introspectSession({ throwOnError: true });
    expect(data.hasUnreadNews).toBe(true);
  });
});
