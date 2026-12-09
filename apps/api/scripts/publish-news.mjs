#!/usr/bin/env node
import { readdir } from 'node:fs/promises';

import pg from 'pg';

// Publishes the news of a deployment: each file of the directory not published yet gets the date of this run and
// the deployed tag; the news of a day of Paris form an edition. A published file keeps its first date and tag, so a
// second run publishes nothing. Its text stays in the file, which the API reads.
// Usage: node publish-news.mjs <directory> <tag>, with DATABASE_URL set

async function main() {
  const [directory, tag] = process.argv.slice(2);
  if (!directory || !tag?.trim()) throw new Error('Usage: node publish-news.mjs <directory> <tag>');

  // The same identifier as NewsDirectory: the file name without .json, its naming is checked by the API
  const newsIds = (await readdir(directory))
    .filter((name) => name.endsWith('.json'))
    .map((name) => name.slice(0, -'.json'.length));

  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    const { rows } = await db.query(
      `INSERT INTO nominations_context.news_publications (news_id, published_at, tag)
       SELECT news_id, now() AT TIME ZONE 'UTC', $2 FROM unnest($1::varchar[]) AS news_id
       ON CONFLICT (news_id) DO NOTHING RETURNING news_id`,
      [newsIds, tag],
    );
    const published = rows.map((row) => row.news_id).sort((a, b) => a.localeCompare(b));
    console.log(
      published.length > 0
        ? `News published by ${tag}: ${published.join(', ')}`
        : `No news published by ${tag}`,
    );
  } finally {
    await db.end();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
