import type { APIRequestContext, BrowserContextOptions, PlaywrightWorkerArgs } from '@playwright/test';

import { AuthHttpClient } from './auth.fixture';

export class ApiHttpClient {
  readonly auth: AuthHttpClient;

  constructor(readonly http: APIRequestContext) {
    this.auth = new AuthHttpClient(http);
  }

  /** without a session, the client is nobody until it logs in */
  static async open(
    playwright: PlaywrightWorkerArgs['playwright'],
    storageState?: BrowserContextOptions['storageState'],
  ): Promise<ApiHttpClient> {
    // see apps/api/.env.e2e
    const token = 'jeton-e2e-de-test';

    return new ApiHttpClient(
      await playwright.request.newContext({
        baseURL: 'http://localhost:3000',
        extraHTTPHeaders: { authorization: `Bearer ${token}` },
        failOnStatusCode: true,
        storageState,
      }),
    );
  }
}
