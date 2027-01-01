import { Injectable, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { DiscoveryService, MetadataScanner } from '@nestjs/core';

import { ApiScope } from '../domain/api-client';

import { apiScopeOf } from './api-scope.metadata';

export type ApiRoute = { method: string; path: string };

/** The routes each scope opens, read once on the handlers that carry `@HasApiScope` */
@Injectable()
export class ApiScopeRoutes {
  private byScope: Map<ApiScope, ApiRoute[]> | undefined;

  constructor(
    private readonly discovery: DiscoveryService,
    private readonly scanner: MetadataScanner,
  ) {}

  of(scope: ApiScope): ApiRoute[] {
    this.byScope ??= this.discover();

    return this.byScope.get(scope) ?? [];
  }

  private discover(): Map<ApiScope, ApiRoute[]> {
    const byScope = new Map<ApiScope, ApiRoute[]>();

    for (const { metatype } of this.discovery.getControllers()) {
      if (typeof metatype !== 'function') continue;
      const prefix = Reflect.getMetadata(PATH_METADATA, metatype) as string;
      const prototype = metatype.prototype as Record<string, object>;

      for (const name of this.scanner.getAllMethodNames(prototype)) {
        const handler = prototype[name] as object;
        const scope = apiScopeOf(handler);
        if (!scope) continue;

        const path = Reflect.getMetadata(PATH_METADATA, handler) as string;
        const method = RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod];
        byScope.set(scope, [...(byScope.get(scope) ?? []), { method, path: openApiPath(prefix, path) }]);
      }
    }

    for (const routes of byScope.values()) {
      routes.sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));
    }

    return byScope;
  }
}

/** `/api/public/v1/` and `candidatures/:candidatureId` make `/api/public/v1/candidatures/{candidatureId}` */
function openApiPath(prefix: string, path: string): string {
  return `/${prefix}/${path}`
    .replaceAll(/\/+/g, '/')
    .replace(/(.)\/$/, '$1')
    .replaceAll(/:(\w+)/g, '{$1}');
}
