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
    id: z.uuid(),
    at: z.iso.datetime(),
    person: option(z.uuid()),
    /** The administrator who acted while logged in as `person` */
    impersonator: option(z.uuid()).nullable(),
    action: option(z.enum(LOGGED_ACTIONS)),
    target: z.object({
      label: z.string(),
      /** null when the target has no page anymore */
      page: z
        .discriminatedUnion('type', [
          z.object({ type: z.literal('SESSION'), sessionId: z.uuid() }),
          z.object({ type: z.literal('NOMINATION_FILE'), sessionId: z.uuid(), nominationFileId: z.uuid() }),
          z.object({ type: z.literal('ORDRE_DU_JOUR'), sessionId: z.uuid(), documentId: z.uuid() }),
          z.object({ type: z.literal('PROCES_VERBAL'), sessionId: z.uuid(), documentId: z.uuid() }),
          z.object({ type: z.literal('NOTICE_DE_RESTITUTION'), documentId: z.uuid() }),
          z.object({ type: z.literal('USER'), userId: z.uuid() }),
          z.object({ type: z.literal('APPEL_A_CANDIDATURES'), appelId: z.uuid() }),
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
    /** The period read when none is asked */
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
