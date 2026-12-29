import type { Page } from '@playwright/test';

import { AdminPage } from './admin.page';
import { CreateSessionPage } from './create-session.page';
import { ManageSessionsPage } from './manage-sessions.page';
import { ManageSingleSessionPage } from './manage-single-session.page';
import { MembresPage } from './membres.page';

export class TestApp {
  readonly pages = {
    createSession: new CreateSessionPage(this),
    manageSessions: new ManageSessionsPage(this),
    session: new ManageSingleSessionPage(this),
    membres: new MembresPage(this),
    admin: new AdminPage(this),
  };

  constructor(readonly page: Page) {}
}
