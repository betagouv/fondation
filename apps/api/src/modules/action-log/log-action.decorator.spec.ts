import { globSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';

import { LOGGED_ACTIONS, type LoggedAction, loggedActionLabel } from './domain/logged-action';
import { loggedActionsOf } from './log-action.decorator';

type Route = { actions: readonly LoggedAction[]; endpoint: string };

/** Every route of the controllers, written as `docs/droits-par-role.md` writes them, and the actions it logs */
async function routesOfControllers(): Promise<Route[]> {
  const routes: Route[] = [];
  const modules = join(__dirname, '..');

  for (const file of globSync('**/*.controller.ts', { cwd: modules })) {
    const exported = (await import(join(modules, file))) as Record<string, unknown>;
    for (const controller of Object.values(exported)) {
      if (typeof controller !== 'function') continue;
      const prefix = Reflect.getMetadata(PATH_METADATA, controller) as string | undefined;
      const prototype = controller.prototype as Record<string, unknown> | undefined;
      for (const key of Object.getOwnPropertyNames(prototype ?? {})) {
        const handler = prototype?.[key];
        if (prefix === undefined || typeof handler !== 'function') continue;
        const path = Reflect.getMetadata(PATH_METADATA, handler) as unknown;
        if (typeof path !== 'string') continue;

        const method = RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod];
        const endpoint = `/${prefix}/${path}`
          .replaceAll(/\/+/g, '/')
          .replace(/(.)\/$/, '$1')
          .replace(/^\/api/, '');
        routes.push({
          actions: loggedActionsOf(handler).map(({ action }) => action),
          endpoint: `${method} ${endpoint}`,
        });
      }
    }
  }

  return routes;
}

/** The « Journal » column of the actions of the API, by endpoint */
function documentedJournal(listing: string): Map<string, string> {
  const journal = new Map<string, string>();
  let headers: string[] = [];
  let part = '';

  for (const line of listing.split('\n')) {
    if (line.startsWith('## ')) part = line;
    if (part !== "## Actions de l'API" || !line.startsWith('| ')) continue;

    const cells = line
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());
    const endpoint = cells
      .map((cell) => /^`((?:GET|POST|PUT|PATCH|DELETE) \/\S*)`$/.exec(cell)?.[1])
      .find(Boolean);
    if (cells.includes('Endpoint')) headers = cells;
    if (endpoint) journal.set(endpoint, cells[headers.indexOf('Journal')] ?? '');
  }

  return journal;
}

/** The labels of the actions a route logs, as the « Journal » column writes them */
function journalOf(actions: readonly LoggedAction[]): string {
  if (actions.length === 0) return '—';

  return LOGGED_ACTIONS.filter((action) => actions.includes(action))
    .map(loggedActionLabel)
    .join(' ; ');
}

describe('LogAction', () => {
  let routes: Route[];

  beforeAll(async () => {
    routes = await routesOfControllers();
  }, 30_000);

  // an action no route declares would never reach the log, whatever its filter promises
  it('is declared by a route for every action', () => {
    const declared = new Set(routes.flatMap(({ actions }) => actions));

    // the login route has no person yet: the authentication writes its line (`internalRecordLogin`)
    const outsideRoutes = new Set(['LOGGED_IN']);
    expect([...declared].sort()).toEqual(
      LOGGED_ACTIONS.filter((action) => !outsideRoutes.has(action)).sort(),
    );
  });

  // a new route is listed with its rights: whether it enters the log is decided at the same time
  it('is told for every action of the API by docs/droits-par-role.md', async () => {
    const listing = await readFile(join(__dirname, '../../../../../docs/droits-par-role.md'), 'utf8');
    const documented = documentedJournal(listing);

    const served = routes.filter(({ actions, endpoint }) => documented.has(endpoint) || actions.length > 0);
    expect(Object.fromEntries(documented)).toEqual(
      Object.fromEntries(served.map(({ actions, endpoint }) => [endpoint, journalOf(actions)])),
    );
  });
});
