import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { dateOnlyJsonSchema } from '../../../../../utils/date-only';
import { DateOnly } from '../../../../../utils/date-only';
import { assertIsDefined } from '../../../../../utils/is-defined';
import { dateToTimeOnly, timeOnlySchema } from '../../../../../utils/time-only';
import { writerOf, writerSchema } from '../../../../../utils/user.util';
import { Db } from '../../../../framework/database';
import { FormationEnum } from '../../../../shared/formation.enum';
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { canValidateDocument } from '../../../shared/domain/document.policies';
import {
  draftTrace,
  draftTraceSchema,
  presentationTraceOf,
  presentationTraceSchema,
  traceOf,
  traceSchema,
} from '../../../shared/infrastructure/document-trace';
import {
  ORDRE_DU_JOUR_CONTENT_VERSIONS,
  ordreDuJourContentOf,
} from '../../../shared/infrastructure/ordre-du-jour-content';
import { canEditPresentationPlan } from '../../domain/presentation-plan.policies';
import { presentationPlanStatusOf, presentationPlanStatusSchema } from '../presentation-plan-status';

const presidentDeSeanceSchema = z.object({ firstName: z.string(), lastName: z.string() });

@Injectable()
export class DetailsPresentationPlanMetadataQuery {
  constructor(private readonly db: Db) {}

  async handle(query: { id: string }): Promise<DetailedPresentationPlanMetadataDto> {
    const plan = await this.db.tx.justicePresentationPlan.findUnique({
      select: {
        author: { select: { firstName: true, id: true, lastName: true } },
        presidentDeSeanceId: true,
        createdAt: true,
        date: true,
        editor: { select: { firstName: true, id: true, lastName: true } },
        endTime: true,
        hasRenunciation: true,
        id: true,
        isManuallyEdited: true,
        isPresented: true,
        justiceDepartmentContactId: true,
        members: { select: { isAbsent: true, memberId: true } },
        ordresDuJour: {
          select: {
            comment: true,
            ordreDuJour: { select: { formation: true } },
            ordreDuJourId: true,
          },
        },
        outdated: true,
        pdfId: true,
        presenter: { select: { firstName: true, id: true, lastName: true } },
        removedOrdresDuJour: {
          orderBy: { removedAt: 'asc' },
          select: {
            ordreDuJour: {
              select: {
                versions: {
                  ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
                  select: {
                    presidentDeSeanceFirstName: true,
                    presidentDeSeanceLastName: true,
                    sessionMeetingDate: true,
                    status: true,
                  },
                },
              },
            },
            ordreDuJourId: true,
            removedAt: true,
            remover: { select: { firstName: true, id: true, lastName: true } },
            takenBy: {
              select: {
                presidentDeSeanceFirstName: true,
                presidentDeSeanceLastName: true,
                date: true,
                id: true,
                time: true,
              },
            },
          },
        },
        secretaireDeSeanceId: true,
        time: true,
        updatedAt: true,
        validatedAt: true,
        validator: { select: { firstName: true, id: true, lastName: true } },
      } satisfies Prisma.JusticePresentationPlanSelect,
      where: { id: query.id },
    });

    if (!plan) throw new NotFoundException();
    const status = presentationPlanStatusOf(plan);

    return {
      id: plan.id,
      presidentDeSeanceId: plan.presidentDeSeanceId,
      secretaireDeSeanceId: plan.secretaireDeSeanceId,
      outdated: plan.outdated,
      status,
      isPresented: plan.isPresented,
      canEdit: canEditPresentationPlan(plan),
      canValidate: canValidateDocument({ isValidated: status === 'VALIDATED' }),
      // a notice has no version underneath: its draft is the notice itself, never opened by the application
      draft: draftTrace({ ...plan, status, systemUpdatedAt: null, systemUpdates: [] }),
      validation: status === 'VALIDATED' ? traceOf(plan.validatedAt, plan.validator) : null,
      presentation: plan.isPresented ? presentationTraceOf(plan) : null,
      isManuallyEdited: plan.isManuallyEdited,
      hasRenunciation: plan.hasRenunciation,
      date: DateOnly.fromUtcDate(plan.date).toJson(),
      time: dateToTimeOnly(plan.time),
      formation: prismaFormationEnumToFormationEnum(
        assertIsDefined(plan.ordresDuJour[0]).ordreDuJour.formation,
      ),
      ordresDuJour: plan.ordresDuJour.map(({ ordreDuJourId, comment }) => ({
        comment,
        id: ordreDuJourId,
      })),
      justiceDepartmentContactId: plan.justiceDepartmentContactId?.toString() ?? null,
      absentMemberIds: plan.members.filter((m) => m.isAbsent).map((m) => m.memberId),
      recordedMemberIds: plan.members.map(({ memberId }) => memberId),
      removedOrdresDuJour: plan.removedOrdresDuJour.flatMap(
        ({ ordreDuJour, ordreDuJourId, remover, removedAt, takenBy }) => {
          const content = ordreDuJourContentOf(ordreDuJour.versions);
          if (!content) return [];

          return [
            {
              ordreDuJour: {
                id: ordreDuJourId,
                sessionMeetingDate: DateOnly.fromUtcDate(content.sessionMeetingDate).toJson(),
                presidentDeSeance: {
                  firstName: content.presidentDeSeanceFirstName,
                  lastName: content.presidentDeSeanceLastName,
                },
              },
              takenBy: {
                id: takenBy.id,
                date: DateOnly.fromUtcDate(takenBy.date).toJson(),
                time: dateToTimeOnly(takenBy.time),
                presidentDeSeance: {
                  firstName: takenBy.presidentDeSeanceFirstName,
                  lastName: takenBy.presidentDeSeanceLastName,
                },
              },
              removedAt: removedAt.toISOString(),
              removedBy: writerOf(remover),
            },
          ];
        },
      ),
    };
  }
}

export class DetailedPresentationPlanMetadataDto extends createZodDto(
  z.object({
    id: z.string(),
    time: timeOnlySchema,
    date: dateOnlyJsonSchema,
    outdated: z.boolean(),
    status: presentationPlanStatusSchema,
    isPresented: z.boolean(),
    canEdit: z.boolean(),
    canValidate: z.boolean(),
    draft: draftTraceSchema,
    validation: traceSchema,
    /** null while the notice is not presented */
    presentation: presentationTraceSchema.nullable(),
    isManuallyEdited: z.boolean(),
    formation: z.enum(FormationEnum),
    ordresDuJour: z.array(z.object({ id: z.string(), comment: z.string() })),
    presidentDeSeanceId: z.string().nullable(),
    secretaireDeSeanceId: z.string().nullable(),
    justiceDepartmentContactId: z.string().nullable(),
    hasRenunciation: z.boolean(),
    absentMemberIds: z.array(z.string()),
    recordedMemberIds: z.array(z.string()),
    removedOrdresDuJour: z.array(
      z.object({
        ordreDuJour: z.object({
          id: z.string(),
          sessionMeetingDate: dateOnlyJsonSchema,
          presidentDeSeance: presidentDeSeanceSchema,
        }),
        takenBy: z.object({
          id: z.string(),
          date: dateOnlyJsonSchema,
          time: timeOnlySchema,
          presidentDeSeance: presidentDeSeanceSchema,
        }),
        removedAt: z.iso.datetime(),
        removedBy: writerSchema,
      }),
    ),
  }),
) {}
