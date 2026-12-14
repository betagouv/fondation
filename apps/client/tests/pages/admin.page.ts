import type { Locator } from '@playwright/test';
import { generateLolfiArchive, type LolfiArchiveContent } from 'lolfi';

import type { IngestedLolfiArchiveDto } from '../../src/generated/api/types';
import { importLolfiSessions } from '../utils/lolfi-import.util';

import type { TestApp } from './test-app';

class LolfiIngestPage {
  constructor(private readonly app: TestApp) {}

  async goto(): Promise<this> {
    await this.app.nav.getByText('Administration').click();
    await this.app.page.getByRole('link', { name: 'Importer une archive LOLFI' }).click();
    await this.app.page.getByRole('heading', { name: 'Importer une archive LOLFI' }).waitFor();

    return this;
  }

  /** comes back once the sessions of the archive are in the lists */
  async upload(data: LolfiArchiveContent): Promise<{ jobId: number }> {
    const archive = await generateLolfiArchive(data);

    return importLolfiSessions({
      http: this.app.page.request,
      names: data.sessions.flatMap(({ name }) => name ?? []),
      send: () => this.sendArchive(archive),
    });
  }

  private async sendArchive(archive: ArrayBuffer): Promise<{ jobId: number }> {
    await this.app.page.getByLabel('Archive LOLFI').setInputFiles([
      {
        buffer: Buffer.from(archive),
        mimeType: 'application/zip',
        name: `LOLFI_CSM_${crypto.randomUUID().replaceAll('-', '')}.zip`,
      },
    ]);

    const lolfiIngestionPromise = this.app.page.waitForResponse('**/api/ingest/v1/lolfi');

    await this.app.page.getByRole('button', { name: 'Enregistrer' }).click();
    await this.app.page.getByRole('heading', { level: 1, name: 'Suivre les ingestions' }).waitFor();
    await this.app.page
      .getByRole('dialog', { name: "Détail d'une ingestion" })
      .getByRole('button', { name: 'Fermer' })
      .click();
    await this.app.page.waitForURL('**/admin/ingestions');

    const { id }: IngestedLolfiArchiveDto = await (await lolfiIngestionPromise).json();

    return { jobId: id };
  }
}

export class AdminPage {
  constructor(private readonly app: TestApp) {}

  goto(page: 'newIngestion'): Promise<LolfiIngestPage> {
    switch (page) {
      case 'newIngestion':
        return new LolfiIngestPage(this.app).goto();
    }
  }

  ingestionRow(jobId: number): Locator {
    return this.app.page
      .getByRole('row')
      .filter({ has: this.app.page.getByRole('link', { exact: true, name: `Ingestion n°${jobId}` }) });
  }
}
