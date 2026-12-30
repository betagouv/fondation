import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { matchRoutes, type LoaderFunction, type LoaderFunctionArgs, type RouteObject } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AUTHORIZED_ROLES } from '@/features/auth/constants/authorized-roles.constants';
import { redirectToGdsPath, ROUTE_PATHS } from '@/utils/route-path.utils';
import { queryClient } from '@queries/query-client';

import { routes } from './routes';

type View = { guards: LoaderFunction[]; path: string };
type Access = { isPublic: boolean; membre: MembreAccess; path: string; secretariat: boolean };
type MembreAccess = 'all' | 'none' | 'siège ou commun';
type NewsAudience = 'MEMBRE' | 'SECRETARIAT_GENERAL';
type News = { audiences: NewsAudience[]; name: string; route?: string };

// only the loaders made by roleGuard run: they ignore the arguments the test cannot provide
const roleGuards = vi.hoisted(() => new WeakSet<LoaderFunction>());

vi.mock('@/features/auth/guards/role-guard', async (importOriginal) => {
  const { roleGuard, ...module } = await importOriginal<typeof import('@/features/auth/guards/role-guard')>();
  return {
    ...module,
    roleGuard: (authorizedRoles: readonly unknown[]) => {
      const guard = roleGuard(authorizedRoles);
      roleGuards.add(guard);
      return guard;
    },
  };
});

function collectViews(children: readonly RouteObject[], parent: View): View[] {
  return children.flatMap((route) => {
    if (route.path && !route.path.startsWith('/')) {
      throw new Error(`${route.path} is relative: its view would take the path of its parent`);
    }

    const path = route.path ?? parent.path;
    const guards =
      typeof route.loader === 'function' && roleGuards.has(route.loader)
        ? [...parent.guards, route.loader]
        : parent.guards;
    const isView = !!(route.Component || route.element || route.lazy) && !!(route.path || route.index);

    return [...(isView ? [{ guards, path }] : []), ...collectViews(route.children ?? [], { guards, path })];
  });
}

async function allows(view: View, user: { isAdmin: boolean; role: string } | null): Promise<boolean> {
  vi.spyOn(queryClient, 'ensureQueryData').mockResolvedValue(user);
  for (const guard of view.guards) {
    if ((await guard({} as LoaderFunctionArgs)) instanceof Response) return false;
  }
  return true;
}

function membreAccessOf(path: string, membres: string[]): MembreAccess {
  if (membres.length === 0) return 'none';
  if (membres.length === AUTHORIZED_ROLES.MEMBRE.length) return 'all';
  if (membres.toSorted().join() === 'MEMBRE_COMMUN,MEMBRE_DU_SIEGE') return 'siège ou commun';
  throw new Error(`${path} lets some membres in but neither all of them nor those of the siège and commun`);
}

function listedMembreAccess(cell: string): MembreAccess {
  if (!cell.startsWith('✓')) return 'none';
  return cell.startsWith('✓ si siège ou commun') ? 'siège ou commun' : 'all';
}

async function accessOf(view: View): Promise<Access> {
  // one after the other: each check mocks the same session query
  const membres: string[] = [];
  for (const role of AUTHORIZED_ROLES.MEMBRE as string[])
    if (await allows(view, { isAdmin: false, role })) membres.push(role);

  return {
    isPublic: await allows(view, null),
    membre: membreAccessOf(view.path, membres),
    path: view.path,
    secretariat: await allows(view, { isAdmin: false, role: 'SECRETARIAT_GENERAL' }),
  };
}

function listedAccesses(listing: string): Access[] {
  const views = listing.split(/^## /m).find((part) => part.startsWith('Vues\n')) ?? '';
  const accesses: Access[] = [];
  let headers: string[] = [];
  let section = '';

  for (const line of views.split('\n')) {
    if (line.startsWith('### ')) section = line.slice(4);
    if (!line.startsWith('| ')) continue;

    const cells = line
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());
    if (!cells[0]!.startsWith('`')) {
      if (cells.includes('Membre')) headers = cells;
      continue;
    }

    accesses.push({
      isPublic: section === 'Pages publiques',
      membre: listedMembreAccess(cells[headers.indexOf('Membre')]!),
      path: cells[0]!.slice(1, -1),
      secretariat: cells[headers.indexOf('Secrétariat général')]!.startsWith('✓'),
    });
  }

  return accesses;
}

const byPath = (a: Access, b: Access) => a.path.localeCompare(b.path);

// the raw files of apps/api/news: the API validates their shape, this test the views they link to
function readNews(): News[] {
  const directory = join(import.meta.dirname, '../../api/news');
  return readdirSync(directory)
    .filter((name) => name.endsWith('.json'))
    .map((name) => ({ ...JSON.parse(readFileSync(join(directory, name), 'utf8')), name }));
}

function pathsOf(paths: object): string[] {
  return Object.values(paths).flatMap((path) => (typeof path === 'string' ? [path] : pathsOf(path)));
}

async function faultsOf(news: readonly News[], router: RouteObject[]): Promise<string[]> {
  const paths = new Set(pathsOf(ROUTE_PATHS));
  const faults: string[] = [];

  for (const { audiences, name, route } of news) {
    if (route === undefined) continue;
    if (!paths.has(route) || route.includes(':')) {
      faults.push(`${name}: ${route} is not a path of ROUTE_PATHS without parameter`);
      continue;
    }

    const matches = matchRoutes(router, route);
    if (!matches) {
      faults.push(`${name}: no view of the router answers ${route}`);
      continue;
    }

    const guards = matches
      .map((match) => match.route.loader)
      .filter((loader): loader is LoaderFunction => typeof loader === 'function' && roleGuards.has(loader));
    const access = await accessOf({ guards, path: route });
    for (const audience of audiences) {
      if (audience === 'MEMBRE' ? access.membre === 'none' : !access.secretariat) {
        faults.push(`${name}: ${audience} cannot enter ${route}`);
      }
    }
  }

  return faults;
}

describe('routes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('match the views listed in docs/droits-par-role.md, with their roles', async () => {
    const listing = readFileSync(join(import.meta.dirname, '../../../docs/droits-par-role.md'), 'utf8');
    const views = new Map(collectViews(routes, { guards: [], path: '/' }).map((view) => [view.path, view]));

    const accesses: Access[] = [];
    for (const view of views.values()) accesses.push(await accessOf(view));

    expect(listedAccesses(listing).toSorted(byPath)).toEqual(accesses.toSorted(byPath));
  });

  it('link the news of apps/api/news to views their audiences can enter', async () => {
    const news = readNews();

    expect(news).not.toEqual([]);
    expect(await faultsOf(news, routes)).toEqual([]);
  });

  it('find the news linked to a view their audiences cannot enter', async () => {
    const news: News[] = [
      { audiences: ['MEMBRE'], name: 'membre.json', route: ROUTE_PATHS.MEMBRE.MAGISTRAT_SEARCH },
      {
        audiences: ['SECRETARIAT_GENERAL'],
        name: 'secretariat.json',
        route: ROUTE_PATHS.SG.MAGISTRAT_SEARCH,
      },
      { audiences: ['MEMBRE', 'SECRETARIAT_GENERAL'], name: 'none.json' },
      {
        audiences: ['MEMBRE', 'SECRETARIAT_GENERAL'],
        name: 'membres-page.json',
        route: ROUTE_PATHS.SG.MANAGE_MEMBRES,
      },
      { audiences: ['SECRETARIAT_GENERAL'], name: 'parameter.json', route: ROUTE_PATHS.SG.GDS.SESSION_ID },
      { audiences: ['SECRETARIAT_GENERAL'], name: 'unknown.json', route: '/secretariat-general/inconnue' },
    ];

    expect(await faultsOf(news, routes)).toEqual([
      `membres-page.json: MEMBRE cannot enter ${ROUTE_PATHS.SG.MANAGE_MEMBRES}`,
      `parameter.json: ${ROUTE_PATHS.SG.GDS.SESSION_ID} is not a path of ROUTE_PATHS without parameter`,
      'unknown.json: /secretariat-general/inconnue is not a path of ROUTE_PATHS without parameter',
    ]);
  });

  it('find the news linked to a path of ROUTE_PATHS that no view answers', async () => {
    const news: News[] = [
      { audiences: ['MEMBRE'], name: 'membre.json', route: ROUTE_PATHS.MEMBRE.MAGISTRAT_SEARCH },
    ];

    expect(await faultsOf(news, [])).toEqual([
      `membre.json: no view of the router answers ${ROUTE_PATHS.MEMBRE.MAGISTRAT_SEARCH}`,
    ]);
  });

  it.each([
    '/secretariat-general/archives/sessions',
    '/secretariat-general/restitutions/notice-1/validation',
    '/secretariat-general/session/session-1/dossiers/proposition-1/observations/observation-1',
    '/secretariat-general/sessions',
    '/secretariat-general/suivi-des-observations',
  ])('redirect the old GDS URL %s under /gds', (pathname) => {
    expect(matchRoutes(routes, pathname)?.at(-1)?.route.loader).toBe(redirectToGdsPath);
  });

  it.each([
    ['/secretariat-general/gds', ROUTE_PATHS.SG.GDS.MANAGE_SESSION],
    ['/secretariat-general/restitutions/passees', ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_RESTITUE],
  ])('redirect %s to %s', async (pathname, location) => {
    const loader = matchRoutes(routes, pathname)?.at(-1)?.route.loader as LoaderFunction;
    const response = (await loader({} as LoaderFunctionArgs)) as Response;

    expect(response.headers.get('Location')).toBe(location);
  });

  it.each([
    ['/secretariat-general/gds/membres', ROUTE_PATHS.SG.MANAGE_MEMBRES],
    ['/secretariat-general/gds/membres/user-1', '/secretariat-general/membres/user-1'],
  ])('redirect the old GDS membres URL %s to %s', async (pathname, location) => {
    const loader = matchRoutes(routes, pathname)?.at(-1)?.route.loader as LoaderFunction;
    const request = new Request(`http://localhost${pathname}`);
    const response = (await loader({ request } as LoaderFunctionArgs)) as Response;

    expect(response.headers.get('Location')).toBe(location);
  });

  it('opens the observations tracking on the siège, with the filters of its link', async () => {
    const pathname = '/secretariat-general/gds/suivi-des-observations';
    const loader = matchRoutes(routes, pathname)?.at(-1)?.route.loader as LoaderFunction;
    const request = new Request(`http://localhost${pathname}?filters=followUps%3A%5B%22ALERT%22%5D`);
    const response = (await loader({ request } as LoaderFunctionArgs)) as Response;

    expect(response.headers.get('Location')).toBe(
      '/secretariat-general/gds/suivi-des-observations/siege?filters=followUps%3A%5B%22ALERT%22%5D',
    );
  });

  it('opens the appels à candidatures on the ongoing ones, with the filters of its link', async () => {
    const pathname = '/secretariat-general/csm/appels-a-candidature';
    const loader = matchRoutes(routes, pathname)?.at(-1)?.route.loader as LoaderFunction;
    const request = new Request(`http://localhost${pathname}?filters=years%3A%5B%222025%22%5D`);
    const response = (await loader({ request } as LoaderFunctionArgs)) as Response;

    expect(response.headers.get('Location')).toBe(
      '/secretariat-general/csm/appels-a-candidature/en-cours?filters=years%3A%5B%222025%22%5D',
    );
  });

  it.each([
    ROUTE_PATHS.SG.MAGISTRAT_SEARCH,
    '/secretariat-general/magistrats/magistrat-1',
    ROUTE_PATHS.SG.MANAGE_MEMBRES,
    '/secretariat-general/membres/user-1',
  ])('leave the page %s common to both pouvoirs where it is', (pathname) => {
    expect(matchRoutes(routes, pathname)?.at(-1)?.route.loader).toBeUndefined();
  });
});
