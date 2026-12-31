import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import {
  API_SCOPES,
  ApiClientStatus,
  ApiScope,
  DEFAULT_LIMITS_PER_MINUTE,
  LIMIT_PER_MINUTE,
  ROTATION_DAYS,
} from '../../domain/api-client';
import { CLIENT_SELECT, ApiClientRepository } from '../api-client.repository';
import { ApiScopeRoutes } from '../api-scope-routes';

const SCOPE_LABELS = {
  'applications:write': {
    label: 'Envoyer les candidatures déposées sur le site',
    shortLabel: 'Candidatures',
  },
  'calls-for-applications:read': {
    label: 'Lire les appels à candidatures publiés et leurs documents',
    shortLabel: 'Appels à candidatures',
  },
  'magistrats:identification': {
    label: 'Identifier un magistrat par son adresse professionnelle',
    shortLabel: 'Identification',
  },
  'magistrats:status': { label: "Relire le statut d'un magistrat", shortLabel: 'Statut' },
} as const satisfies Record<ApiScope, { label: string; shortLabel: string }>;

/** A scope stored before its routes were removed keeps its id as short label */
function listedScope(scope: string): z.infer<typeof ListedScopeSchema> {
  return { id: scope, shortLabel: SCOPE_LABELS[scope as ApiScope]?.shortLabel ?? scope };
}

function servedStatus(status: ApiClientStatus): ListedApiClientsDto['items'][number]['status'] {
  switch (status.value) {
    case 'ACTIVE':
      return status;
    case 'REVOKED':
      return { since: status.since.toISOString(), value: status.value };
    case 'ROTATING':
      return { until: status.until.toISOString(), value: status.value };
  }
}

/** A handful of clients: the list comes in one go */
@Injectable()
export class ListApiClientsQuery {
  constructor(
    private readonly db: Db,
    private readonly scopeRoutes: ApiScopeRoutes,
  ) {}

  async handle(query: { now: Date }): Promise<ListedApiClientsDto> {
    const clients = await this.db.tx.apiClient.findMany({
      orderBy: { createdAt: 'asc' },
      select: { ...CLIENT_SELECT, lastTokenIssuedAt: true, name: true } satisfies Prisma.ApiClientSelect,
    });

    return {
      items: clients.map(({ lastTokenIssuedAt, name, ...stored }) => {
        const client = ApiClientRepository.toDomain(stored);

        return {
          allowedIps: stored.allowedIps,
          authLimitPerMinute: client.authLimitPerMinute,
          canEndSecretRotation: client.canEndSecretRotation(query.now),
          canRevoke: client.canRevoke(),
          canRotateSecret: client.canRotateSecret(query.now),
          canUpdate: client.canUpdate(),
          id: client.id,
          lastTokenIssuedAt: lastTokenIssuedAt?.toISOString() ?? null,
          name,
          scopes: stored.scopes.map(({ limitPerMinute, scope }) => ({
            limitPerMinute,
            scope: listedScope(scope),
          })),
          status: servedStatus(client.status(query.now)),
        };
      }),
      limitPerMinute: LIMIT_PER_MINUTE,
      scopes: API_SCOPES.map((id) => ({
        id,
        ...SCOPE_LABELS[id],
        defaultLimitPerMinute: DEFAULT_LIMITS_PER_MINUTE[id],
        routes: this.scopeRoutes.of(id),
      })),
      secretRotationDays: ROTATION_DAYS,
    };
  }
}

const ListedScopeSchema = z.object({
  id: z.string(),
  shortLabel: z.string().meta({ description: 'Names the scope where room is short, as in a table' }),
});

export class ListedApiClientsDto extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        allowedIps: z.array(z.object({ ip: z.string() })),
        authLimitPerMinute: z.number().int(),
        canEndSecretRotation: z.boolean(),
        canRevoke: z.boolean(),
        canRotateSecret: z.boolean(),
        canUpdate: z.boolean(),
        id: z.string(),
        lastTokenIssuedAt: z.iso.datetime().nullable(),
        name: z.string(),
        scopes: z.array(z.object({ limitPerMinute: z.number(), scope: ListedScopeSchema })),
        status: z.discriminatedUnion('value', [
          z.object({ value: z.literal('ACTIVE') }),
          z.object({
            until: z.iso.datetime().meta({ description: 'The replaced secret is refused from then' }),
            value: z.literal('ROTATING'),
          }),
          z.object({ since: z.iso.datetime(), value: z.literal('REVOKED') }),
        ]),
      }),
    ),
    limitPerMinute: z
      .object({ max: z.number().int(), min: z.number().int() })
      .meta({ description: 'The bounds of a limit, for the authentication as for a scope' }),
    scopes: z
      .array(
        z.object({
          defaultLimitPerMinute: z
            .number()
            .int()
            .meta({ description: 'The limit a client gets when the scope is opened to it' }),
          id: z.enum(API_SCOPES),
          label: z.string(),
          routes: z
            .array(z.object({ method: z.string(), path: z.string() }))
            .meta({ description: 'The routes the scope opens, sorted by path then method' }),
          shortLabel: z.string().meta({ description: 'Names the scope where room is short, as in a table' }),
        }),
      )
      .meta({ description: 'The scopes a client may be given, each opening one or more routes' }),
    secretRotationDays: z
      .object({ default: z.number().int(), max: z.number().int() })
      .meta({ description: 'How many days the replaced secret may stay valid after a rotation' }),
  }),
) {}
