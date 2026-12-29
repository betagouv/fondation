import type { Request as ExpressRequest } from 'express';

import { type RoutedTarget, targetOfRoute } from './domain/action-target';
import type { LoggedAction } from './domain/logged-action';

const META_LOGGED_ACTIONS = Symbol('logged actions');

/** Reads the request and the body of the response once the route succeeded: no target, no line */
export type ActionTargets = (request: ExpressRequest, responseBody: unknown) => readonly RoutedTarget[];

export type DeclaredAction = { action: LoggedAction; removesTarget: boolean; targets: ActionTargets };

/** By default, the nomination file or the session the path names */
const targetOfPath: ActionTargets = (request) => [
  targetOfRoute({
    nominationFileId:
      request.params.nominationFileId === undefined ? undefined : pathParam(request, 'nominationFileId'),
    sessionId: pathParam(request, 'sessionId'),
  }),
];

/**
 * Writes a line of the action log once the route succeeded, outside of its transaction (see the ADR of the action
 * log). Decorators stack: a request doing two actions writes two lines
 *
 * @param options.removesTarget the route deletes its target for good, and what the line keeps of it with it (the
 *   session of a document): the target is read from the request before the route
 */
export function LogAction(
  action: LoggedAction,
  targets: ActionTargets = targetOfPath,
  { removesTarget = false }: { removesTarget?: boolean } = {},
): MethodDecorator {
  return (_target, _key, descriptor) => {
    const handler = descriptor.value as object;
    Reflect.defineMetadata(
      META_LOGGED_ACTIONS,
      [...loggedActionsOf(handler), { action, removesTarget, targets }],
      handler,
    );
  };
}

/** The targets (those of the path by default) only when the body of the request satisfies `holds` */
export function when(
  holds: (body: unknown) => boolean,
  targets: ActionTargets = targetOfPath,
): ActionTargets {
  return (request, responseBody) => (holds(request.body) ? targets(request, responseBody) : []);
}

/** The observation the path names, or the one the route created */
export const observationOfRoute: ActionTargets = (request, responseBody) => [
  {
    nominationFileId: pathParam(request, 'nominationFileId'),
    observationId:
      request.params.observationId === undefined
        ? createdId(responseBody)
        : pathParam(request, 'observationId'),
    sessionId: pathParam(request, 'sessionId'),
    type: 'OBSERVATION',
  },
];

/** The ordre du jour or the procès-verbal the path names: its session is read before writing the line */
export function documentOfRoute(type: 'ORDRE_DU_JOUR' | 'PROCES_VERBAL', param: string): ActionTargets {
  return (request) => [{ documentId: pathParam(request, param), type }];
}

export const noticeDeRestitutionOfRoute: ActionTargets = (request) => [
  { documentId: pathParam(request, 'noticeDeRestitutionId'), type: 'NOTICE_DE_RESTITUTION' },
];

/** The document the route created, in the session its path names when it has one */
export function createdDocument(
  type: 'NOTICE_DE_RESTITUTION' | 'ORDRE_DU_JOUR' | 'PROCES_VERBAL',
): ActionTargets {
  return (request, responseBody) => {
    const documentId = createdId(responseBody);
    return [
      type === 'NOTICE_DE_RESTITUTION'
        ? { documentId, type }
        : { documentId, sessionId: pathParam(request, 'sessionId'), type },
    ];
  };
}

/** The rapport the path names: its nomination file and its session are read before writing the line */
export const rapportOfRoute: ActionTargets = (request) => [
  { rapportId: pathParam(request, 'rapportId'), type: 'RAPPORT' },
];

/** The appel à candidatures the path names */
export const appelOfRoute: ActionTargets = (request) => [
  { appelId: pathParam(request, 'appelId'), type: 'APPEL_A_CANDIDATURES' },
];

/** The appel à candidatures the route created */
export const createdAppel: ActionTargets = (_request, responseBody) => [
  { appelId: createdId(responseBody), type: 'APPEL_A_CANDIDATURES' },
];

/** The account the path names */
export const accountOfRoute: ActionTargets = (request) => [
  { type: 'USER', userId: pathParam(request, 'userId') },
];

/** The account the route created */
export const createdAccount: ActionTargets = (_request, responseBody) => [
  { type: 'USER', userId: createdId(responseBody) },
];

/** The account of the person logged in, unless an administrator is logged in as them */
export const ownAccount: ActionTargets = ({ user }) =>
  user?.type === 'human' && !user.impersonation ? [{ type: 'USER', userId: user.id }] : [];

/** The account an administrator is logged in as, when they are */
export const impersonatedAccount: ActionTargets = ({ user }) =>
  user?.type === 'human' && user.impersonation ? [{ type: 'USER', userId: user.id }] : [];

/** A parameter of the path, which Express 5 types as a list for its wildcards */
export function pathParam(request: ExpressRequest, name: string): string {
  const value = request.params[name];
  if (typeof value !== 'string') throw new Error(`The route of a logged action has no ${name} in its path`);

  return value;
}

function createdId(responseBody: unknown): string {
  const id = (responseBody as { id?: unknown } | null | undefined)?.id;
  if (typeof id !== 'string')
    throw new Error('The route of a logged creation answers without the id it created');

  return id;
}

export function loggedActionsOf(handler: object): readonly DeclaredAction[] {
  return (Reflect.getMetadata(META_LOGGED_ACTIONS, handler) as DeclaredAction[] | undefined) ?? [];
}
