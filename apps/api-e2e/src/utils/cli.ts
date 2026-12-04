import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

/**
 * Runs a command of the api CLI on the e2e database, and fails with it
 *
 * The CLI runs from the `dist` that the start of the api builds: with `API_URL`, an api started elsewhere, it may be
 * missing or outdated (`pnpm --filter api build`)
 */
export async function runCli(...args: [command: string, ...options: string[]]): Promise<void> {
  await promisify(execFile)('pnpm', ['--filter', 'api', 'cli:e2e', ...args]);
}
