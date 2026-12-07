import { ApiScope } from '../domain/api-client';

// Apart from the guard: `ApiScopeRoutes` reads it, and importing the guard there would close a cycle through
// `ApiClientsService`
export const META_SCOPE = Symbol();

export function apiScopeOf(handler: object): ApiScope | undefined {
  return Reflect.getMetadata(META_SCOPE, handler) as ApiScope | undefined;
}
