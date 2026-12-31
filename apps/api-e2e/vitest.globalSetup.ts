// oxlint-disable no-console
import * as http from 'node:http';
import { type AddressInfo } from 'node:net';

import postgres from 'postgres';
import { type TestProject } from 'vitest/node';

import { makeLoggedInUserFixture } from './src/fixtures/auth.fixture.ts';
import { makeLolfiFixture } from './src/fixtures/lolfi.fixture.ts';
import { makeCreateSessionFixture } from './src/fixtures/session.fixture.ts';
import { TestStepsAdmin } from './src/steps.ts';
import { startApi } from './src/utils/api.ts';
import { fonctions, juridictions } from './src/utils/seed.ts';

const databaseUrl = process.env.DATABASE_URL ?? 'postgres://fondation:secret@localhost:5435/fondation_test';

async function truncate() {
  const sql = postgres(databaseUrl, { onnotice: () => {} });
  await sql`
    -- one statement: each cascade reaches the same tables, and emptying one again in a transaction takes longer
    truncate
      -- the users, the juridictions and the magistrats below take with them the journal, the targets and the
      -- candidatures of the appels, not the appels
      "appels_a_candidatures_context"."appel_a_candidatures",
      "appels_a_candidatures_context"."appel_a_candidatures_destinataire",
      "data_administration_context"."fonction",
      "data_administration_context"."grade",
      "data_administration_context"."juridictions",
      "data_administration_context"."magistrat",
      "data_administration_context"."session",
      "docs"."ordre_du_jour",
      "files_context"."files",
      "identity_and_access_context"."api_clients",
      "identity_and_access_context"."login_attempts",
      "identity_and_access_context"."unrecognised_magistrat_email",
      "identity_and_access_context"."users",
      "jobs"."ingestion_job",
      "jobs"."lolfi_transparence_anomaly",
      "reports_context"."rapports",
      "sessions_context"."session",
      "support_context"."news_publications"
    cascade;

    -- the files of assets/news, published at fixed dates: two news of a same day of Paris, one later, one whose
    -- file left the build. FON-1000004 is never published
    insert into "support_context"."news_publications" ("news_id", "published_at", "tag")
    values
      ('FON-1000001', '2026-03-02T08:00:00', 'e2e'),
      ('FON-1000002', '2026-03-02T16:00:00', 'e2e'),
      ('FON-1000003', '2026-04-10T08:00:00', 'e2e'),
      ('FON-1000099', '2026-05-20T08:00:00', 'e2e');

    -- truncating the users takes the help pages along, which the migration created once
    insert into "support_context"."help_pages" ("content", "page", "updated_at")
    values ('', 'MEMBRE', now()), ('', 'SECRETARIAT_GENERAL', now());
  `.simple();

  await sql.end();
}

function id(prefix: string) {
  return (
    prefix +
    '_' +
    Array.from(crypto.getRandomValues(new Uint8Array(6)))
      .map((x) => x.toString(32))
      .join('')
  );
}

async function seed(apiUrl: string) {
  const logIn = makeLoggedInUserFixture(apiUrl);

  const admin: TestStepsAdmin = await logIn('ADMIN');
  const sessions = makeCreateSessionFixture(admin, makeLolfiFixture({ admin, baseUrl: apiUrl }));

  await sessions.createMany([
    {
      candidates: [
        {
          firstName: 'user #1 first name',
          lastName: 'user #1 last name',
          poste: {
            fonction: fonctions.PR,
            juridiction: juridictions['CA  LYON'],
          },
          targetPoste: {
            fonction: fonctions.PR,
            juridiction: juridictions['CA  AIX EN PROVENCE'],
          },
        },
        {
          firstName: `user #2 first name`,
          lastName: 'user #2 last name',
          poste: {
            fonction: fonctions.PR,
            juridiction: juridictions['CA  REIMS'],
          },
          targetPoste: {
            fonction: fonctions.PR,
            juridiction: juridictions['CA  AMIENS'],
          },
        },
        {
          firstName: `user #3 first name`,
          lastName: 'user #3 last name',
          poste: {
            fonction: fonctions.PR,
            juridiction: juridictions['TJ  NARBONNE'],
          },
          targetPoste: {
            fonction: fonctions.PR,
            juridiction: juridictions['TJ  GRASSE'],
          },
        },
        {
          firstName: `user #4 first name`,
          lastName: 'user #4 last name',
          poste: {
            fonction: fonctions.PR,
            juridiction: juridictions['TJ  BEZIERS'],
          },
          targetPoste: {
            fonction: fonctions.PR,
            juridiction: juridictions['TJ  TOULON'],
          },
        },
      ],
      createdAt: '01/07/2026',
      name: `${id('seed')}|PARQUET`,
    },
    {
      candidates: [
        {
          firstName: `user #4 first name`,
          lastName: 'user #4 last name',
          poste: {
            fonction: fonctions.P,
            juridiction: juridictions['CA  GRENOBLE'],
          },
          targetPoste: {
            fonction: fonctions.P,
            juridiction: juridictions['CA  AMIENS'],
          },
        },
      ],
      createdAt: '01/07/2026',
      name: `${id('seed')}|SIEGE`,
    },
  ]);
}

async function startAlertCollector(provide: TestProject['provide']): Promise<[tchapUrl: string, teardown: () => void]> {
  const alerts: unknown[] = [];

  const collector = http.createServer((request, response) => {
    if (request.method === 'GET') {
      response.setHeader('content-type', 'application/json');
      response.end(JSON.stringify(alerts));
      return;
    }

    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      try {
        alerts.push(JSON.parse(Buffer.concat(chunks).toString()));
      } catch {
        console.error(`Unreadable alert: ${Buffer.concat(chunks).toString()}`);
      }

      response.end();
    });
  });

  await new Promise<void>((resolve) => collector.listen(0, '127.0.0.1', resolve));

  const { port } = collector.address() as AddressInfo;
  const tchapUrl = `http://127.0.0.1:${port}`;
  provide('tchapUrl', tchapUrl);

  return [tchapUrl, () => collector.close()];
}

async function startServer(
  provide: TestProject['provide'],
  tchapUrl: string,
): Promise<[apiUrl: string, teardown: () => void | Promise<void>]> {
  if (process.env.API_URL) {
    provide('apiUrl', process.env.API_URL);
    return [
      process.env.API_URL,
      () => {
        /* noop */
      },
    ];
  }

  const [apiUrl, stop] = await startApi(tchapUrl);

  provide('apiUrl', apiUrl);
  return [apiUrl, stop];
}

export default async function setup({ provide }: TestProject) {
  await truncate();
  provide('databaseUrl', databaseUrl);
  const [tchapUrl, stopCollector] = await startAlertCollector(provide);
  const [apiUrl, teardown] = await startServer(provide, tchapUrl);
  await seed(apiUrl);

  return async () => {
    await teardown();
    stopCollector();
  };
}
