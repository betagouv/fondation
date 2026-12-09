import { execFile } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { inject } from 'vitest';

import { test } from '../fixtures.ts';

const SCRIPT = fileURLToPath(new URL('../../../api/scripts/publish-news.mjs', import.meta.url));

/** what migrate.sh runs after migrating, with the deployed tag */
function publishNews(directory: string, tag: string) {
  return promisify(execFile)('node', [SCRIPT, directory, tag], {
    env: { ...process.env, DATABASE_URL: inject('databaseUrl') },
  });
}

test.describe('News publication E2E', () => {
  test('should publish each news once, at the date and with the tag of the deployment that brought it', async ({
    expect,
    onTestFinished,
    sql,
  }) => {
    const directory = await mkdtemp(join(tmpdir(), 'news-'));
    onTestFinished(() => rm(directory, { recursive: true }));
    const [first, second, third] = [randomInt(1e6), randomInt(1e6), randomInt(1e6)].map((n) => `FON-${n}`);
    await writeFile(join(directory, `${first}.json`), '{}');
    await writeFile(join(directory, `${second}.json`), '{}');

    const before = Date.now();
    await publishNews(directory, 'IT1S1-1');
    const after = Date.now();
    await writeFile(join(directory, `${third}.json`), '{}');
    await writeFile(join(directory, 'README.md'), '# Nouveautés');
    await publishNews(directory, 'IT1S1-2');

    const publications = await sql<{ newsId: string; publishedAt: number; tag: string }[]>`
      select news_id as "newsId", (extract(epoch from published_at) * 1000)::float8 as "publishedAt", tag
      from nominations_context.news_publications
      where news_id in ${sql([first!, second!, third!, 'README'])}
      order by tag, news_id
    `;
    const { publishedAt } = publications[0]!;
    expect(publishedAt).toBeGreaterThanOrEqual(before);
    expect(publishedAt).toBeLessThanOrEqual(after);
    expect(publications).toEqual([
      ...[first!, second!].sort().map((newsId) => ({ newsId, publishedAt, tag: 'IT1S1-1' })),
      { newsId: third, publishedAt: expect.toSatisfy((date: number) => date >= after), tag: 'IT1S1-2' },
    ]);
  });

  test('should refuse to publish without the deployed tag', async ({ expect, onTestFinished, sql }) => {
    const directory = await mkdtemp(join(tmpdir(), 'news-'));
    onTestFinished(() => rm(directory, { recursive: true }));
    const newsId = `FON-${randomInt(1e6)}`;
    await writeFile(join(directory, `${newsId}.json`), '{}');

    await expect(publishNews(directory, '')).rejects.toThrow(/Usage/);

    expect(await sql`select from nominations_context.news_publications where news_id = ${newsId}`).toHaveLength(0);
  });
});
