import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema, TYPED_DATE_RANGE } from '../../../../utils/date-only';
import { writerOf, writerSchema } from '../../../../utils/user.util';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { alertRulesOf, alertsOf } from '../../domain/poste-alert';
import { posteStatusOf } from '../../domain/poste-status';
import {
  REASON_DETAIL_MAX_LENGTH,
  vacanceReasonOf,
  vacanceReasons,
  WITHDRAWAL_EFFECTS,
  withdrawalEffectOf,
} from '../../domain/vacance-poste';
import { readsVacanceDetails, type VeilleDesPostesReader } from '../../domain/veille-des-postes-reader';
import { HeldPosteFinder } from '../finders/held-poste.finder';
import { MagistratPropositionsFinder } from '../finders/magistrat-propositions.finder';
import { alertJson, magistratAlertSchema, posteStatusSchema, vacanceReasonSchema } from '../magistrat-alerts';

@Injectable()
export class FindVacancePosteQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly heldPostes: HeldPosteFinder,
    private readonly propositions: MagistratPropositionsFinder,
  ) {}

  @Transactional()
  async handle({
    magistratId,
    posteId,
    reader,
  }: {
    magistratId: string;
    posteId: number;
    reader: VeilleDesPostesReader;
  }): Promise<FoundVacancePosteDto> {
    const withDetails = readsVacanceDetails(reader);
    const poste = await this.heldPostes.byMagistrat({ magistratId, posteId });
    const held = poste.magistratTenure === 'CURRENT' ? poste : null;
    const vacance = await this.db.tx.vacancePoste.findUnique({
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
      } satisfies Prisma.VacancePosteSelect,
      where: { primaryKey: { magistratId, posteId } },
    });
    const propositions = await this.propositions.byMagistrats({ magistratIds: held ? [magistratId] : [] });
    const today = DateOnly.fromInstantInParis(this.clock.now());
    const alerts = held
      ? alertsOf(
          {
            birthDate: held.birthDate,
            civility: held.civility,
            installationDate: held.installationDate,
            proposition: propositions.get(magistratId) ?? null,
          },
          alertRulesOf(held.watched),
          today,
        )
      : [];

    return {
      // as the tables give them: a filter may leave the row out once the status changed
      alerts: alerts.map(alertJson),
      detailMaxLength: REASON_DETAIL_MAX_LENGTH,
      reasons: vacanceReasons(),
      startDateRange: TYPED_DATE_RANGE,
      status: posteStatusOf(
        {
          alertCount: alerts.length,
          held: held !== null,
          vacance: vacance && {
            reason: vacance.reason,
            reasonDetail: withDetails ? vacance.reasonDetail : null,
            startDate: DateOnly.fromUtcDate(vacance.startDate),
          },
        },
        today,
      ),
      vacance:
        vacance && withDetails
          ? {
              attachments: vacance.attachments.map(({ file }) => ({
                addedAt: file.createdAt.toISOString(),
                addedBy: writerOf(file.createdBy),
                id: file.id,
                name: file.name,
                size: file.sizeInBytes,
              })),
              reason: vacanceReasonOf(vacance.reason),
              reasonDetail: vacance.reasonDetail,
              startDate: DateOnly.fromUtcDate(vacance.startDate).toJson(),
              updatedAt: vacance.updatedAt.toISOString(),
              updatedBy: writerOf(vacance.author),
            }
          : null,
      withdrawalEffect: withdrawalEffectOf(poste),
    };
  }
}

export class FoundVacancePosteDto extends createZodDto(
  z.object({
    alerts: z.array(magistratAlertSchema),
    detailMaxLength: z.number().int(),
    reasons: z.array(vacanceReasonSchema.extend({ detailRequired: z.boolean() })),
    startDateRange: z.object({ max: z.iso.date(), min: z.iso.date() }),
    status: posteStatusSchema,
    /** null while the status comes from LOLFI or for a membre since the status already gives the reason and the date */
    vacance: z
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
        reason: vacanceReasonSchema,
        reasonDetail: z.string().nullable(),
        startDate: dateOnlyJsonSchema,
        updatedAt: z.iso.datetime(),
        updatedBy: writerSchema,
      })
      .nullable(),
    withdrawalEffect: z.enum(WITHDRAWAL_EFFECTS),
  }),
) {}
