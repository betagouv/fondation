import type { APIRequestContext } from '@playwright/test';
import { format } from 'date-fns';
import { generateLolfiArchive, type LolfiCandidate } from 'lolfi';

import type {
  AffectRapporteursDto,
  CreateObservationDto,
  DefinePropositionsOutcomeDto,
  IngestedLolfiArchiveDto,
  PaginatedPropositions,
} from '../../src/generated/api/types';
import { importLolfiSessions } from '../utils/lolfi-import.util';

type Candidates = readonly [LolfiCandidate, ...LolfiCandidate[]];

/** what the session has gone through before the test starts, the same for each of its propositions */
export type SessionStage = {
  outcome?: { comment: string | null; value: NonNullable<DefinePropositionsOutcomeDto['outcome']> };
  /** affected to every proposition, then published to the membres */
  rapporteurs?: readonly [{ id: string }, ...{ id: string }[]];
};

/** the propositions come in the order of the candidates, the name is unique to find the session in a list */
export type CreatedSession = {
  id: string;
  name: string;
  propositions: { id: string; magistratId: string }[];
};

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
    const propositions = await this.findPropositions(id, candidates);
    await this.bringTo(id, propositions, stage);

    return { id, name, propositions };
  }

  /** received today */
  async addObservation({
    observant,
    proposition,
    session,
  }: {
    observant: { magistratId: string };
    proposition: { id: string };
    session: { id: string };
  }): Promise<void> {
    const form: CreateObservationDto['form'] = {
      dateReception: new Date().toISOString().split('T')[0],
      magistratId: observant.magistratId,
    };
    await this.http.post(`/api/sessions/v2/${session.id}/propositions/${proposition.id}/observations`, {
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

  private async findPropositions(
    sessionId: string,
    candidates: Candidates,
  ): Promise<CreatedSession['propositions']> {
    const response = await this.http.get(`/api/sessions/v2/${sessionId}/propositions`, {
      params: { limit: candidates.length },
    });
    const { items }: PaginatedPropositions = await response.json();

    return candidates.map(({ firstName, lastName }) => {
      const magistrat = `${lastName} ${firstName}`.toLowerCase();
      const proposition = items.find(({ content }) => content.nomMagistrat.toLowerCase() === magistrat);
      if (!proposition?.content.detectedMagistratId) {
        throw new Error(`no proposition of the session ${sessionId} is about ${magistrat}`);
      }

      return { id: proposition.id, magistratId: proposition.content.detectedMagistratId };
    });
  }

  private async bringTo(
    sessionId: string,
    propositions: CreatedSession['propositions'],
    { outcome, rapporteurs }: SessionStage,
  ): Promise<void> {
    if (rapporteurs) {
      const rapporteurIds = rapporteurs.map(({ id }) => id);
      await this.http.post(`/api/sessions/v2/${sessionId}/propositions/rapporteurs`, {
        data: {
          items: propositions.map(({ id }) => ({ propositionId: id, rapporteurIds })),
        } satisfies AffectRapporteursDto,
      });
      await this.http.post(`/api/sessions/v2/${sessionId}/propositions/rapporteurs/versions`);
    }

    if (outcome) {
      const { comment, value } = outcome;
      await this.http.put(`/api/sessions/v2/${sessionId}/propositions/outcome`, {
        data: {
          items: propositions.map(({ id }) => ({ comment, propositionId: id })),
          outcome: value,
        } satisfies DefinePropositionsOutcomeDto,
      });
    }
  }
}
