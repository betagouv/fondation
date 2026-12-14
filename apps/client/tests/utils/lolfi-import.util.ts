import { expect, type APIRequestContext } from '@playwright/test';
import postgres from 'postgres';

import type { DetailedJobDto, ListedNominationSessionsDto } from '../../src/generated/api/types';
import { databaseUrl } from '../empty-database';

/** known to the browser tests alone, the API takes no advisory lock */
const IMPORT_LOCK = 946;

/** the three waits of an import end before a test given 30 s does, for their message to tell what never came */
const LOCK_TIMEOUT = 10_000;
const POLLING = { intervals: [100], timeout: 8_000 };

/**
 * Sends an archive, then waits for the API to list its sessions. Every import of the browser tests goes through here,
 * one at a time whatever the number of workers:
 * - the API takes an archive while another job is about to start, then leaves the second one idle for good
 * - it creates the sessions after the job succeeded, and two imports at once could create the same one twice
 *
 * @returns the ids of the sessions, in the order of their names
 */
export async function importLolfiSessions(props: {
  http: APIRequestContext;
  names: readonly string[];
  send: () => Promise<{ jobId: number }>;
}): Promise<{ jobId: number; sessionIds: string[] }> {
  return withImportLock(async () => {
    const { jobId } = await props.send();
    await waitForSuccess(props.http, jobId);

    const sessionIds: string[] = [];
    for (const name of props.names) sessionIds.push(await waitForSession(props.http, name));

    return { jobId, sessionIds };
  });
}

/** holds the lock on a connection of its own: closing it, or losing the worker, releases the lock */
async function withImportLock<T>(action: () => Promise<T>): Promise<T> {
  const sql = postgres(databaseUrl, { connection: { lock_timeout: LOCK_TIMEOUT }, max: 1 });

  try {
    await sql`select pg_advisory_lock(${IMPORT_LOCK})`.catch((cause) => {
      throw new Error(`the turn to import a LOLFI archive did not come within ${LOCK_TIMEOUT} ms`, { cause });
    });

    return await action();
  } finally {
    await sql.end();
  }
}

async function waitForSuccess(http: APIRequestContext, jobId: number): Promise<void> {
  async function findJob(): Promise<DetailedJobDto> {
    const response = await http.get(`/api/jobs/v1/${jobId}`, { failOnStatusCode: true });
    return response.json();
  }

  await expect
    .poll(async () => (await findJob()).status, {
      ...POLLING,
      message: `the LOLFI ingestion #${jobId} should end`,
    })
    .not.toMatch(/IDLE|RUNNING/);

  const { files, messages, status } = await findJob();
  const reasons = [...messages, ...files.flatMap((file) => file.messages)].map(({ text }) => text);
  expect(status, `the LOLFI ingestion #${jobId} should succeed: ${reasons.join(', ')}`).toBe('SUCCEEDED');
}

async function waitForSession(http: APIRequestContext, name: string): Promise<string> {
  async function findId(): Promise<string | undefined> {
    const response = await http.get('/api/sessions/v2/garde-des-sceaux', {
      failOnStatusCode: true,
      params: { search: name },
    });
    const { items }: ListedNominationSessionsDto = await response.json();

    return items[0]?.id;
  }

  await expect
    .poll(findId, { ...POLLING, message: `the session "${name}" should be created by its LOLFI ingestion` })
    .toBeDefined();

  return (await findId())!;
}
