import type { APIRequestContext } from '@playwright/test';
import { format } from 'date-fns';
import { generateLolfiArchive, type LolfiCandidate } from 'lolfi';

import type { IngestedLolfiArchiveDto } from '../../src/generated/api/types';
import { importLolfiSessions } from '../utils/lolfi-import.util';

/** the name is unique, to find the session in a list */
export type CreatedSession = { id: string; name: string };

// TODO: see apps/api-e2e/src/fixtures/session.fixture.ts, which also brings a session to a later stage
export class SessionFixture {
  constructor(private readonly http: APIRequestContext) {}

  /** LOLFI makes one session per formation: the candidates all target a function of the same one */
  async createOne(session: {
    candidates: readonly [LolfiCandidate, ...LolfiCandidate[]];
  }): Promise<CreatedSession> {
    const name = `Transparence ${crypto.randomUUID()}`;
    const archive = await generateLolfiArchive({
      sessions: [
        { candidates: [...session.candidates], createdAt: format(new Date(), 'dd/MM/yyyy'), label: name },
      ],
    });

    const {
      sessionIds: [id],
    } = await importLolfiSessions({
      http: this.http,
      names: [name],
      send: () => this.sendArchive(archive),
    });

    return { id: id!, name };
  }

  private async sendArchive(archive: ArrayBuffer): Promise<{ jobId: number }> {
    const response = await this.http.post('/api/ingest/v1/lolfi', {
      multipart: {
        file: { buffer: Buffer.from(archive), mimeType: 'application/zip', name: 'LOLFI_CSM.zip' },
      },
    });
    const { id }: IngestedLolfiArchiveDto = await response.json();

    return { jobId: id };
  }
}
