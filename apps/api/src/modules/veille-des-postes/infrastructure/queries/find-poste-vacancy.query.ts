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
import { REASON_DETAIL_MAX_LENGTH, vacancyReasonOf, vacancyReasons } from '../../domain/poste-vacancy';
import { readsVacancyDetails, type VeilleDesPostesReader } from '../../domain/veille-des-postes-reader';
import { HeldPosteFinder } from '../finders/held-poste.finder';
import { HolderPropositionsFinder } from '../finders/holder-propositions.finder';
import { alertJson, holderAlertSchema, posteStatusSchema, vacancyReasonSchema } from '../holder-alerts';

@Injectable()
export class FindPosteVacancyQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly heldPostes: HeldPosteFinder,
    private readonly propositions: HolderPropositionsFinder,
  ) {}

  @Transactional()
  async handle({
    magistratId,
    reader,
  }: {
    magistratId: string;
    reader: VeilleDesPostesReader;
  }): Promise<FoundPosteVacancyDto> {
    const withDetails = readsVacancyDetails(reader);
    const held = await this.heldPostes.byHolder({ magistratId });
    const vacancy = await this.db.tx.posteVacancy.findUnique({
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
      } satisfies Prisma.PosteVacancySelect,
      where: { primaryKey: { magistratId, posteId: held.posteId } },
    });
    const propositions = await this.propositions.byHolders({ magistratIds: [magistratId] });
    const today = DateOnly.fromInstantInParis(this.clock.now());
    const alerts = alertsOf(
      {
        birthDate: held.birthDate,
        civility: held.civility,
        installationDate: held.installationDate,
        proposition: propositions.get(magistratId) ?? null,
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
      status: posteStatusOf(
        {
          alertCount: alerts.length,
          held: true,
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
    };
  }
}

export class FoundPosteVacancyDto extends createZodDto(
  z.object({
    alerts: z.array(holderAlertSchema),
    detailMaxLength: z.number().int(),
    reasons: z.array(vacancyReasonSchema.extend({ detailRequired: z.boolean() })),
    startDateRange: z.object({ max: z.iso.date(), min: z.iso.date() }),
    status: posteStatusSchema,
    /** null while the status comes from LOLFI or for a membre since the status already gives the reason and the date */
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
  }),
) {}
