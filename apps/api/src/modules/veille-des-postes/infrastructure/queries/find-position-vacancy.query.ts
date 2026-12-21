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
  VACANCY_REASONS,
  vacancyReasonOf,
  vacancyReasons,
} from '../../domain/position-vacancy';
import { readsAuthorship, type VeilleReader } from '../../domain/veille-reader';
import { HeldPositionFinder } from '../finders/held-position.finder';
import { HolderProposalsFinder } from '../finders/holder-proposals.finder';
import { alertJson, holderAlertSchema, positionStatusSchema } from '../holder-alerts';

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
    reader,
  }: {
    magistratId: string;
    reader: VeilleReader;
  }): Promise<FoundPositionVacancyDto> {
    const withAuthorship = readsAuthorship(reader);
    const held = await this.heldPositions.byHolder({ magistratId });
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
      where: { primaryKey: { magistratId, positionId: held.positionId } },
    });
    const proposals = await this.proposals.byHolders({ magistratIds: [magistratId] });
    const today = DateOnly.fromInstantInParis(this.clock.now());
    const alerts = alertsOf(
      {
        birthDate: held.birthDate,
        civility: held.civility,
        installationDate: held.installationDate,
        proposal: proposals.get(magistratId) ?? null,
      },
      alertRulesOf(held.watched),
      today,
    );

    return {
      // as the tables give them: a filter may leave the row out once the status changed
      alerts: alerts.map(alertJson),
      detailMaxLength: REASON_DETAIL_MAX_LENGTH,
      reasons: vacancyReasons(),
      startDateRange: TYPED_DATE_RANGE,
      status: positionStatusOf(
        {
          alertCount: alerts.length,
          held: true,
          vacancy: vacancy && {
            reason: vacancy.reason,
            reasonDetail: vacancy.reasonDetail,
            startDate: DateOnly.fromUtcDate(vacancy.startDate),
          },
        },
        today,
      ),
      vacancy: vacancy && {
        attachments: vacancy.attachments.map(({ file }) => ({
          addedAt: withAuthorship ? file.createdAt.toISOString() : null,
          addedBy: withAuthorship ? writerOf(file.createdBy) : null,
          id: file.id,
          name: file.name,
          size: file.sizeInBytes,
        })),
        reason: vacancyReasonOf(vacancy.reason),
        reasonDetail: vacancy.reasonDetail,
        startDate: DateOnly.fromUtcDate(vacancy.startDate).toJson(),
        updatedAt: withAuthorship ? vacancy.updatedAt.toISOString() : null,
        updatedBy: withAuthorship ? writerOf(vacancy.author) : null,
      },
    };
  }
}

const vacancyReasonSchema = z.object({ id: z.enum(VACANCY_REASONS), label: z.string() });

export class FoundPositionVacancyDto extends createZodDto(
  z.object({
    alerts: z.array(holderAlertSchema),
    detailMaxLength: z.number().int(),
    reasons: z.array(vacancyReasonSchema.extend({ detailRequired: z.boolean() })),
    startDateRange: z.object({ max: z.iso.date(), min: z.iso.date() }),
    status: positionStatusSchema,
    /** null while the status is the one computed from LOLFI */
    vacancy: z
      .object({
        attachments: z.array(
          z.object({
            /** null for a member like the other authors and dates of the changes */
            addedAt: z.iso.datetime().nullable(),
            addedBy: writerSchema,
            id: z.string(),
            name: z.string(),
            size: z.number().int().nullable(),
          }),
        ),
        reason: vacancyReasonSchema,
        reasonDetail: z.string().nullable(),
        startDate: dateOnlyJsonSchema,
        updatedAt: z.iso.datetime().nullable(),
        updatedBy: writerSchema,
      })
      .nullable(),
  }),
) {}
