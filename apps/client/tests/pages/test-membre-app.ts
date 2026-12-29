import type { Page } from '@playwright/test';

import type { Account } from '../utils/accounts';

import { MembreHomePage } from './membres/home.page';
import { MembreRapportPage } from './membres/rapport.page';
import { MembreSessionPage } from './membres/session.page';

/** this is intended to be the entry point for an app from a membre point of view */
export class TestMembreApp {
  readonly pages = {
    home: new MembreHomePage(this),
    rapport: new MembreRapportPage(this),
    session: new MembreSessionPage(this),
  };

  constructor(
    readonly page: Page,
    readonly membre: Account['user'],
  ) {}
}
