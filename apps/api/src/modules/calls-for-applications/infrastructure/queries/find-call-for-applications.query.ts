import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { callForApplicationsHeadingOf, callForApplicationsTitleOf } from '../../domain/call-for-applications';
import {
  CALL_FOR_APPLICATIONS_SIGNATORIES,
  signatoriesOf,
  signatoryChoicesOf,
} from '../../domain/call-for-applications-document';
import { callForApplicationsPeriodOf, periodOf } from '../../domain/call-for-applications-period';
import { activeApplicationCountsBy } from '../../domain/listed-application';
import { callForApplicationsPeriodSchema, callForApplicationsSchema } from '../call-for-applications.dto';

import {
  CALL_SELECT,
  CHANGE_SELECT,
  COUNTED_APPLICATION_SELECT,
  callDtoOf,
  callOf,
} from './call-for-applications-item';

@Injectable()
export class FindCallForApplicationsQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  @Transactional()
  async handle(query: { actor: { isAdmin: boolean }; id: string }): Promise<FoundCallForApplicationsDto> {
    const row = await this.db.tx.callForApplications.findUnique({
      select: CALL_SELECT satisfies Prisma.CallForApplicationsSelect,
      where: { id: query.id },
    });
    if (!row) throw new NotFoundException();

    const changes = await this.db.tx.callForApplicationsChange.findMany({
      orderBy: [{ at: 'desc' }, { id: 'asc' }],
      select: CHANGE_SELECT satisfies Prisma.CallForApplicationsChangeSelect,
      where: { callId: query.id },
    });
    const edited = await this.db.tx.callForApplicationsDocument.count({
      where: { callId: query.id, html: { not: null } },
    });
    const call = callOf(row);
    const signatories = signatoriesOf(call.type);
    const holders =
      signatories.length === 0
        ? []
        : await this.db.tx.user.findMany({
            select: {
              firstName: true,
              fonctionAuCsm: true,
              gender: true,
              lastName: true,
            } satisfies Prisma.UserSelect,
            where: { fonctionAuCsm: { in: [...signatories] } },
          });
    const today = DateOnly.fromInstantInParis(this.clock.now());
    const activeApplicationCounts = activeApplicationCountsBy(
      await this.db.tx.application.findMany({
        select: COUNTED_APPLICATION_SELECT satisfies Prisma.ApplicationSelect,
        where: { callId: query.id },
      }),
      ({ callId }) => callId,
      today,
    );
    return {
      applicationCount: row._count.applications,
      call: callDtoOf({
        activeApplicationCount: activeApplicationCounts.get(query.id) ?? 0,
        actor: query.actor,
        call,
        changes,
        isDocumentEdited: edited > 0,
        today,
      }),
      heading: callForApplicationsHeadingOf(call.type),
      period: callForApplicationsPeriodOf(periodOf(call, today)),
      signatories: signatoryChoicesOf(call.type, holders),
      title: callForApplicationsTitleOf(call),
    };
  }
}

export class FoundCallForApplicationsDto extends createZodDto(
  z.object({
    /** withdrawn and closed applications included */
    applicationCount: z.number().int(),
    call: callForApplicationsSchema,
    heading: z.string(),
    /** in progress until the day after its deadline */
    period: callForApplicationsPeriodSchema,
    /** who may sign its document with the president first: only a call of the Cour de cassation offers a choice */
    signatories: z.array(z.object({ id: z.enum(CALL_FOR_APPLICATIONS_SIGNATORIES), label: z.string() })),
    /** the positions the call targets */
    title: z.string(),
  }),
) {}
