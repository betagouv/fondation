import type { APIRequestContext } from '@playwright/test';
import { format } from 'date-fns';
import { generateLolfiArchive, type LolfiCandidate } from 'lolfi';

import type {
  AffectRapporteursDto,
  CreateObservationDto,
  DefineNominationFilesOutcomeDto,
  IngestedLolfiArchiveDto,
  PaginatedNominationFiles,
} from '../../src/generated/api/types';
import { importLolfiSessions } from '../utils/lolfi-import.util';

type Candidates = readonly [LolfiCandidate, ...LolfiCandidate[]];

/** what the session has gone through before the test starts, the same for each of its nomination files */
export type SessionStage = {
  outcome?: { comment: string | null; value: NonNullable<DefineNominationFilesOutcomeDto['outcome']> };
  /** affected to every nomination file, then published to the membres */
  rapporteurs?: readonly [{ id: string }, ...{ id: string }[]];
};

/** the nomination files come in the order of the candidates, the name is unique to find the session in a list */
export type CreatedSession = { files: { id: string; magistratId: string }[]; id: string; name: string };

// TODO: see apps/api-e2e/src/fixtures/session.fixture.ts, the same stages on the generated SDK
export class SessionFixture {
  constructor(private readonly http: APIRequestContext) {}

  /** LOLFI makes one session per formation: the candidates all target a fonction of the same one */
  async createOne(
    session: { candidates: Candidates; publishedAt?: Date },
    stage: SessionStage = {},
  ): Promise<CreatedSession> {
    const { candidates, publishedAt = new Date() } = session;
    const name = `Transparence ${crypto.randomUUID()}`;
    const archive = await generateLolfiArchive({
      sessions: [{ candidates: [...candidates], createdAt: format(publishedAt, 'dd/MM/yyyy'), label: name }],
    });

    const { sessionIds } = await importLolfiSessions({
      http: this.http,
      names: [name],
      send: () => this.sendArchive(archive),
    });
    const id = sessionIds[0]!;
    const files = await this.findFiles(id, candidates);
    await this.bringTo(id, files, stage);

    return { files, id, name };
  }

  /** received today */
  async addObservation({
    file,
    observant,
    session,
  }: {
    file: { id: string };
    observant: { magistratId: string };
    session: { id: string };
  }): Promise<void> {
    const form: CreateObservationDto['form'] = {
      dateReception: new Date().toISOString().split('T')[0],
      magistratId: observant.magistratId,
    };
    await this.http.post(`/api/sessions/v2/${session.id}/files/${file.id}/observations`, {
      multipart: {
        form: { buffer: Buffer.from(JSON.stringify(form)), mimeType: 'application/json', name: 'form' },
      },
    });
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

  private async findFiles(sessionId: string, candidates: Candidates): Promise<CreatedSession['files']> {
    const response = await this.http.get(`/api/sessions/v2/${sessionId}/files`, {
      params: { limit: candidates.length },
    });
    const { items }: PaginatedNominationFiles = await response.json();

    return candidates.map(({ firstName, lastName }) => {
      const magistrat = `${lastName} ${firstName}`.toLowerCase();
      const file = items.find(({ content }) => content.nomMagistrat.toLowerCase() === magistrat);
      if (!file?.content.detectedMagistratId) {
        throw new Error(`no nomination file of the session ${sessionId} is about ${magistrat}`);
      }

      return { id: file.id, magistratId: file.content.detectedMagistratId };
    });
  }

  private async bringTo(
    sessionId: string,
    files: CreatedSession['files'],
    { outcome, rapporteurs }: SessionStage,
  ): Promise<void> {
    if (rapporteurs) {
      const rapporteurIds = rapporteurs.map(({ id }) => id);
      await this.http.post(`/api/sessions/v2/${sessionId}/files/rapporteurs`, {
        data: {
          items: files.map(({ id }) => ({ nominationFileId: id, rapporteurIds })),
        } satisfies AffectRapporteursDto,
      });
      await this.http.post(`/api/sessions/v2/${sessionId}/files/rapporteurs/versions`);
    }

    if (outcome) {
      const { comment, value } = outcome;
      await this.http.put(`/api/sessions/v2/${sessionId}/files/outcome`, {
        data: {
          items: files.map(({ id }) => ({ comment, nominationFileId: id })),
          outcome: value,
        } satisfies DefineNominationFilesOutcomeDto,
      });
    }
  }
}
