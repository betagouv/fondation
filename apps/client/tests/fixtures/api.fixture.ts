import type { APIRequestContext, BrowserContextOptions, PlaywrightWorkerArgs } from '@playwright/test';

import { AuthHttpClient } from './auth.fixture';

export class ApiHttpClient {
  readonly auth: AuthHttpClient;

  constructor(readonly http: APIRequestContext) {
    this.auth = new AuthHttpClient(http);
  }

  /** the session is always given: left out, Playwright lends the client the one of the browser under test */
  static async open(
    playwright: PlaywrightWorkerArgs['playwright'],
    storageState: NonNullable<BrowserContextOptions['storageState']>,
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
