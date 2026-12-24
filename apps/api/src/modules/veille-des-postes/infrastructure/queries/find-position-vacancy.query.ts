import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema, TYPED_DATE_RANGE } from '../../../../utils/date-only';
import { writerOf, writerSchema } from '../../../../utils/user.util';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { alertRulesOf, alertsOf } from '../../domain/position-alert';
import { positionStatusOf } from '../../domain/position-status';
import {
  REASON_DETAIL_MAX_LENGTH,
  vacancyReasonOf,
  vacancyReasons,
  WITHDRAWAL_EFFECTS,
  withdrawalEffectOf,
} from '../../domain/position-vacancy';
import { readsVacancyDetails, type VeilleReader } from '../../domain/veille-reader';
import { HeldPositionFinder } from '../finders/held-position.finder';
import { HolderProposalsFinder } from '../finders/holder-proposals.finder';
import { alertJson, holderAlertSchema, positionStatusSchema, vacancyReasonSchema } from '../holder-alerts';

@Injectable()
export class FindPositionVacancyQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly heldPositions: HeldPositionFinder,
    private readonly proposals: HolderProposalsFinder,
  ) {}

  @Transactional()
  async handle({
    magistratId,
    positionId,
    reader,
  }: {
    magistratId: string;
    positionId: number;
    reader: VeilleReader;
  }): Promise<FoundPositionVacancyDto> {
    const withDetails = readsVacancyDetails(reader);
    const position = await this.heldPositions.byHolder({ magistratId, positionId });
    const held = position.holderStatus === 'CURRENT' ? position : null;
    const vacancy = await this.db.tx.positionVacancy.findUnique({
      select: {
        attachments: {
          orderBy: { file: { createdAt: 'desc' } },
          select: {
            file: {
              select: {
                createdAt: true,
                createdBy: { select: { firstName: true, id: true, lastName: true } },
                id: true,
                name: true,
                sizeInBytes: true,
              },
            },
          },
        },
        author: { select: { firstName: true, id: true, lastName: true } },
        reason: true,
        reasonDetail: true,
        startDate: true,
        updatedAt: true,
      } satisfies Prisma.PositionVacancySelect,
      where: { primaryKey: { magistratId, positionId } },
    });
    const proposals = await this.proposals.byHolders({ magistratIds: held ? [magistratId] : [] });
    const today = DateOnly.fromInstantInParis(this.clock.now());
    const alerts = held
      ? alertsOf(
          {
            birthDate: held.birthDate,
            civility: held.civility,
            installationDate: held.installationDate,
            proposal: proposals.get(magistratId) ?? null,
          },
          alertRulesOf(held.watched),
          today,
        )
      : [];

    return {
      // as the tables give them: a filter may leave the row out once the status changed
      alerts: alerts.map(alertJson),
      detailMaxLength: REASON_DETAIL_MAX_LENGTH,
      reasons: vacancyReasons(),
      startDateRange: TYPED_DATE_RANGE,
      status: positionStatusOf(
        {
          alertCount: alerts.length,
          held: held !== null,
          vacancy: vacancy && {
            reason: vacancy.reason,
            reasonDetail: withDetails ? vacancy.reasonDetail : null,
            startDate: DateOnly.fromUtcDate(vacancy.startDate),
          },
        },
        today,
      ),
      vacancy:
        vacancy && withDetails
          ? {
              attachments: vacancy.attachments.map(({ file }) => ({
                addedAt: file.createdAt.toISOString(),
                addedBy: writerOf(file.createdBy),
                id: file.id,
                name: file.name,
                size: file.sizeInBytes,
              })),
              reason: vacancyReasonOf(vacancy.reason),
              reasonDetail: vacancy.reasonDetail,
              startDate: DateOnly.fromUtcDate(vacancy.startDate).toJson(),
              updatedAt: vacancy.updatedAt.toISOString(),
              updatedBy: writerOf(vacancy.author),
            }
          : null,
      withdrawalEffect: withdrawalEffectOf(position),
    };
  }
}

export class FoundPositionVacancyDto extends createZodDto(
  z.object({
    alerts: z.array(holderAlertSchema),
    detailMaxLength: z.number().int(),
    reasons: z.array(vacancyReasonSchema.extend({ detailRequired: z.boolean() })),
    startDateRange: z.object({ max: z.iso.date(), min: z.iso.date() }),
    status: positionStatusSchema,
    /** null while the status comes from LOLFI or for a member since the status already gives the reason and the date */
    vacancy: z
      .object({
        attachments: z.array(
          z.object({
            addedAt: z.iso.datetime(),
            addedBy: writerSchema,
            id: z.string(),
            name: z.string(),
            size: z.number().int().nullable(),
          }),
        ),
        reason: vacancyReasonSchema,
        reasonDetail: z.string().nullable(),
        startDate: dateOnlyJsonSchema,
        updatedAt: z.iso.datetime(),
        updatedBy: writerSchema,
      })
      .nullable(),
    withdrawalEffect: z.enum(WITHDRAWAL_EFFECTS),
  }),
) {}
