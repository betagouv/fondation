import type { Request as ExpressRequest } from 'express';

import { type ActionTarget, targetOfRoute } from './domain/action-target';
import type { LoggedAction } from './domain/logged-action';

const META_LOGGED_ACTIONS = Symbol('logged actions');

/** Reads the request and the body of the response once the route succeeded: no target, no line */
export type ActionTargets = (request: ExpressRequest, responseBody: unknown) => readonly ActionTarget[];

export type DeclaredAction = { action: LoggedAction; targets: ActionTargets };

/**
 * Writes a line of the action log once the route succeeded, outside of its transaction (see the ADR of the action
 * log). Decorators stack: a request doing two actions writes two lines
 *
 * @param targets by default, the nomination file or the session the path names
 */
export function LogAction(
  action: LoggedAction,
  targets: ActionTargets = (request) => [
    targetOfRoute({
      nominationFileId:
        request.params.nominationFileId === undefined ? undefined : pathParam(request, 'nominationFileId'),
      sessionId: pathParam(request, 'sessionId'),
    }),
  ],
): MethodDecorator {
  return (_target, _key, descriptor) => {
    const handler = descriptor.value as object;
    Reflect.defineMetadata(META_LOGGED_ACTIONS, [...loggedActionsOf(handler), { action, targets }], handler);
  };
}

/** A parameter of the path, which Express 5 types as a list for its wildcards */
export function pathParam(request: ExpressRequest, name: string): string {
  const value = request.params[name];
  if (typeof value !== 'string') throw new Error(`The route of a logged action has no ${name} in its path`);

  return value;
}

export function loggedActionsOf(handler: object): readonly DeclaredAction[] {
  return (Reflect.getMetadata(META_LOGGED_ACTIONS, handler) as DeclaredAction[] | undefined) ?? [];
}
