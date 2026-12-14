import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import type { APIRequestContext } from '@playwright/test';

import type { RegisterUserDto } from '../../src/generated/api/types';
import type { RegisteredUser } from '../fixtures/auth.fixture';

/**
 * One user per role, registered and logged in once by auth.setup.ts, then shared by the tests of every worker:
 * a test that changes a user registers its own. The names give initials without ambiguity, and no title is given
 * since only one user can hold each.
 */
export const accounts = {
  admin: { firstName: 'alice', isAdmin: true, lastName: 'admin', role: 'ADJOINT_SECRETAIRE_GENERAL' },
  parquetMember: { firstName: 'pauline', lastName: 'parquet', role: 'MEMBRE_DU_PARQUET' },
  secretariatGeneral: {
    firstName: 'solange',
    lastName: 'secretariat',
    role: 'ADJOINT_SECRETAIRE_GENERAL',
  },
  siegeMember: { firstName: 'sabine', lastName: 'siege', role: 'MEMBRE_DU_SIEGE' },
} as const satisfies Record<string, Partial<RegisterUserDto>>;

export type AccountName = keyof typeof accounts;

export type Account = {
  storageState: Awaited<ReturnType<APIRequestContext['storageState']>>;
  user: Pick<RegisteredUser, 'firstName' | 'id' | 'lastName'>;
};

function accountPath(name: AccountName): string {
  return `playwright/.auth/${name}.json`;
}

export async function saveAccount(name: AccountName, account: Account): Promise<void> {
  const path = accountPath(name);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(account));
}

export async function readAccount(name: AccountName): Promise<Account> {
  return JSON.parse(await readFile(accountPath(name), 'utf8'));
}
