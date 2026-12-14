import type { Page } from '@playwright/test';

import type { Account } from '../utils/accounts';

import { MemberHomePage } from './members/home.page';

/** this is intended to be the entry point for an app from a member point of view */
export class TestMemberApp {
  readonly pages = {
    home: new MemberHomePage(this),
  };

  constructor(
    readonly page: Page,
    readonly member: Account['user'],
  ) {}
}
