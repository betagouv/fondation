import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { listOf } from '../../../utils/query-list';
import { createPaginatedZodDto } from '../../framework/pagination';
import { ACTION_LOG_PERIODS } from '../domain/action-log-period';
import { ACTION_KINDS, LOGGED_ACTIONS } from '../domain/logged-action';

export class ListActionLogsQueryDto extends createZodDto(
  z.object({
    actions: listOf(z.enum(LOGGED_ACTIONS)),
    kinds: listOf(z.enum(ACTION_KINDS)),
    /** `defaultPeriod` of the filters when absent */
    period: z.enum(ACTION_LOG_PERIODS).optional(),
    /** Finds the actions of these people, those an administrator did in their place and those they did in another's */
    personIds: listOf(z.uuid()),
    sessionIds: listOf(z.uuid()),
  }),
) {}

const option = <T extends z.ZodType<string>>(id: T) => z.object({ id, label: z.string() });

export class ListedActionLogsDto extends createPaginatedZodDto(
  z.object({
    action: option(z.enum(LOGGED_ACTIONS)),
    at: z.iso.datetime(),
    id: z.uuid(),
    impersonator: option(z.uuid()).nullable(),
    person: option(z.uuid()),
    target: z.object({
      label: z.string(),
      /** null when the target has no page anymore */
      page: z
        .discriminatedUnion('type', [
          z.object({ sessionId: z.uuid(), type: z.literal('SESSION') }),
          z.object({ propositionId: z.uuid(), sessionId: z.uuid(), type: z.literal('PROPOSITION') }),
          z.object({ documentId: z.uuid(), sessionId: z.uuid(), type: z.literal('ORDRE_DU_JOUR') }),
          z.object({ documentId: z.uuid(), sessionId: z.uuid(), type: z.literal('PROCES_VERBAL') }),
          z.object({ documentId: z.uuid(), type: z.literal('NOTICE_DE_RESTITUTION') }),
          z.object({ type: z.literal('USER'), userId: z.uuid() }),
          z.object({ appelId: z.uuid(), type: z.literal('APPEL_A_CANDIDATURES') }),
        ])
        .nullable(),
    }),
  }),
) {}

/** The people and the sessions offered are only those the log has lines of */
export class ListedActionLogFiltersDto extends createZodDto(
  z.object({
    /** Sorted by label */
    actions: z.array(option(z.enum(LOGGED_ACTIONS))),
    defaultPeriod: z.enum(ACTION_LOG_PERIODS),
    kinds: z.array(option(z.enum(ACTION_KINDS))),
    /** The log starts with its production and loses its lines after its retention: nothing older is in it. null while empty */
    oldestAt: z.iso.datetime().nullable(),
    periods: z.array(option(z.enum(ACTION_LOG_PERIODS))),
    persons: z.array(option(z.uuid())),
    /** How long a line is kept, written for a sentence: « un an ». The nightly purge deletes the older ones */
    retention: z.string(),
    sessions: z.array(option(z.uuid())),
  }),
) {}
