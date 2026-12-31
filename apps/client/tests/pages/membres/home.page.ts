import type { Locator } from '@playwright/test';

import type { TestMembreApp } from '../test-membre-app';

export class MembreHomePage {
  constructor(readonly app: TestMembreApp) {}

  async goto(): Promise<void> {
    await this.app.page.goto('/transparences');
    await this.app.page.getByRole('heading', { level: 1, name: this.app.membre.lastName }).waitFor();
  }

  affectedSessionLink(sessionName: string): Locator {
    return this.sessionCard(sessionName)
      .filter({ has: this.propositionsByState })
      .getByRole('heading', { level: 3 })
      .getByRole('link');
  }

  nonAffectedSessionLink(sessionName: string): Locator {
    return this.sessionCard(sessionName)
      .filter({ hasNot: this.propositionsByState })
      .getByRole('heading', { level: 3 })
      .getByRole('link');
  }

  private get propositionsByState(): Locator {
    return this.app.page.getByRole('list', { name: 'Vos dossiers par état' });
  }

  private sessionCard(sessionName: string): Locator {
    return this.app.page.getByRole('article').filter({ hasText: sessionName });
  }
}
