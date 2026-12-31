import * as crypto from 'node:crypto';

import { createClient, createConfig, type Client } from '../generated/api/client/index.ts';
import type { SendCandidatureDto } from '../generated/api/types.ts';
import type { TestSteps } from '../steps.ts';
import { dayFromToday, isoDayFromToday } from './dates.ts';
import { pdf } from './files.ts';

type Sent = Pick<SendCandidatureDto, 'appelACandidatures' | 'magistrat' | 'target'> & Partial<SendCandidatureDto>;

/** stands for the site of the candidats, the only one the API takes the candidatures and the identifications from */
export class CandidatSite {
  readonly #client: Client;
  readonly #steps: TestSteps;

  private constructor(client: Client, steps: TestSteps) {
    this.#client = client;
    this.#steps = steps;
  }

  /** the access is revoked once the data is written: nothing keeps its secret */
  static async open(
    { admin, allowedIps, baseUrl }: { admin: TestSteps; allowedIps: readonly string[]; baseUrl: string },
    use: (site: CandidatSite) => Promise<void>,
  ): Promise<void> {
    const { data: created } = await admin.apiClients.createApiClient({
      body: {
        allowedIps: allowedIps.map((ip) => ({ ip })),
        name: `Données fictives du ${Object.values(dayFromToday(0)).join('/')}`,
        scopes: [{ id: 'candidatures:write' }, { id: 'magistrats:identification' }],
      },
      throwOnError: true,
    });

    try {
      const { data } = await admin.apiClients.authenticateApiClient({
        body: { client_id: created.id, client_secret: created.secret, grant_type: 'client_credentials' },
        throwOnError: true,
      });
      const client = createClient(createConfig({ baseUrl, headers: { Authorization: `Bearer ${data.access_token}` } }));
      await use(new CandidatSite(client, admin));
    } finally {
      await admin.apiClients.revokeApiClient({ path: { clientId: created.id }, throwOnError: true });
    }
  }

  async send(sent: Sent, { withdrawn = false }: { withdrawn?: boolean } = {}): Promise<void> {
    const submittedAt = sent.submittedAt ?? `${isoDayFromToday(-1)}T09:15:00Z`;
    const body: SendCandidatureDto = {
      attachment: null,
      changedAt: submittedAt,
      contact: { email: 'candidature@exemple.fr', phone: '06 00 00 00 00' },
      magistratStatus: 'VERIFIED',
      priorProfession: null,
      relatedMagistrats: [],
      spouse: null,
      status: 'SUBMITTED',
      submittedAt,
      ...sent,
    };
    const path = { candidatureId: crypto.randomUUID() };

    await this.#steps.candidatures.sendCandidature({ body, client: this.#client, path, throwOnError: true });
    if (withdrawn) {
      await this.#steps.candidatures.sendCandidature({
        body: { ...body, changedAt: new Date().toISOString(), status: 'WITHDRAWN' },
        client: this.#client,
        path,
        throwOnError: true,
      });
    }
  }

  async sendAttachment(name: string): Promise<{ id: string; name: string }> {
    const file = pdf(name);
    const id = crypto.randomUUID();
    await this.#steps.candidatures.sendAttachment({
      body: file,
      // the SDK would send the file as JSON
      bodySerializer: null,
      client: this.#client,
      headers: { 'Content-Type': file.type },
      path: { attachmentId: id },
      throwOnError: true,
    });

    return { id, name: file.name };
  }

  /** an address that no magistrat has is kept for an administrator to attach */
  async identify(email: string): Promise<void> {
    await this.#steps.magistrats.identifyMagistrat({ body: { email }, client: this.#client, throwOnError: true });
  }
}
