import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { dateOnlyJsonSchema } from '../../../../../utils/date-only';
import { DateOnly } from '../../../../../utils/date-only';
import { dateToTimeOnly, timeOnlySchema } from '../../../../../utils/time-only';
import { writerOf, writerSchema } from '../../../../../utils/user.util';
import { Db } from '../../../../framework/database';
import { FormationEnum } from '../../../../shared/formation.enum';
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { canPresentPlan } from '../../domain/presentation-plan.policies';
import { presentationPlanStatusOf, presentationPlanStatusSchema } from '../presentation-plan-status';

@Injectable()
export class ListNonPresentedPlansQuery {
  constructor(private readonly db: Db) {}

  async handle(): Promise<ListedNonPresentedPlansDto> {
    const plans = await this.db.tx.justicePresentationPlan.findMany({
      select: {
        author: { select: { firstName: true, id: true, lastName: true } },
        presidentDeSeanceFirstName: true,
        presidentDeSeanceLastName: true,
        createdAt: true,
        date: true,
        editor: { select: { firstName: true, id: true, lastName: true } },
        id: true,
        isPresented: true,
        ordresDuJour: {
          select: { ordreDuJour: { select: { formation: true } } },
          take: 1,
        },
        outdated: true,
        pdfId: true,
        removedOrdresDuJour: { select: { ordreDuJourId: true }, take: 1 },
        time: true,
        updatedAt: true,
      } satisfies Prisma.JusticePresentationPlanSelect,
      where: { isPresented: false },
    });

    return {
      items: plans.flatMap((plan) => {
        if (!plan.ordresDuJour[0]?.ordreDuJour?.formation) return [];

        const { formation } = plan.ordresDuJour[0].ordreDuJour;
        const status = presentationPlanStatusOf(plan);
        return [
          {
            id: plan.id,
            time: dateToTimeOnly(plan.time),
            date: DateOnly.fromUtcDate(plan.date).toJson(),
            outdated: plan.outdated,
            hasRemovedOrdresDuJour: plan.removedOrdresDuJour.length > 0,
            createdAt: plan.createdAt.toISOString(),
            createdBy: writerOf(plan.author),
            updatedAt: plan.updatedAt?.toISOString() ?? null,
            updatedBy: writerOf(plan.editor),
            status,
            canPresent: canPresentPlan({
              isPresented: plan.isPresented,
              isValidated: status === 'VALIDATED',
            }),
            formation: prismaFormationEnumToFormationEnum(formation),
            presidentDeSeance: {
              firstName: plan.presidentDeSeanceFirstName,
              lastName: plan.presidentDeSeanceLastName,
            },
          },
        ];
      }),
    };
  }
}

export class ListedNonPresentedPlansDto extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        id: z.string(),
        time: timeOnlySchema,
        date: dateOnlyJsonSchema,
        outdated: z.boolean(),
        hasRemovedOrdresDuJour: z.boolean(),
        status: presentationPlanStatusSchema,
        canPresent: z.boolean(),
        createdAt: z.iso.datetime(),
        createdBy: writerSchema,
        updatedAt: z.iso.datetime().nullable(),
        updatedBy: writerSchema,
        formation: z.enum(FormationEnum),
        presidentDeSeance: z.object({ firstName: z.string(), lastName: z.string() }),
      }),
    ),
  }),
) {}
