import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import { candidatureStateOf, magistratStatusOf } from '../../domain/listed-candidature';
import { CANDIDATURE_APPEL_SELECT, candidatureAppelOf, candidatureAppelSchema } from '../candidature-appel';
import { candidatureMagistratGradeAndPosteSchema } from '../candidature-magistrat';
import { candidatureMagistratStatusSchema, candidatureStateSchema } from '../candidature-status.dto';
import {
  CANDIDATURE_TARGET_POSTE_SELECT,
  candidatureTargetPosteOf,
  candidatureTargetPosteSchema,
} from '../candidature-target-poste';
import { MagistratCurrentPosteFinder } from '../finders/magistrat-current-poste.finder';

@Injectable()
export class FindCandidatureQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly magistratCurrentPosteFinder: MagistratCurrentPosteFinder,
  ) {}

  async handle(query: { appelId: string; candidatureId: string }): Promise<FoundCandidatureDto> {
    const candidature = await this.db.tx.candidature.findUnique({
      select: {
        appel: { select: CANDIDATURE_APPEL_SELECT },
        attachmentName: true,
        changedAt: true,
        comment: true,
        contactEmail: true,
        contactPhone: true,
        magistrat: {
          select: {
            currentPosteId: true,
            firstName: true,
            grade: true,
            lastName: true,
            marriedName: true,
            nominationDate: true,
          },
        },
        magistratStatus: true,
        priorProfession: true,
        priorProfessionEndedOn: true,
        priorWorkplace: true,
        relatedMagistrats: {
          orderBy: { rank: 'asc' },
          select: { firstName: true, lastName: true, relationship: true },
        },
        replacedAt: true,
        spouseProfession: true,
        spouseWorkplace: true,
        status: true,
        submittedAt: true,
        ...CANDIDATURE_TARGET_POSTE_SELECT,
      } satisfies Prisma.CandidatureSelect,
      where: { appelId: query.appelId, id: query.candidatureId },
    });
    if (!candidature) throw new NotFoundException();
    const { currentPosteId, grade } = candidature.magistrat;
    const currentPostes = await this.magistratCurrentPosteFinder.among([currentPosteId]);
    const { closedOn, modifiedOn, status, withdrawnOn } = candidatureStateOf(
      candidature,
      DateOnly.fromOptionalUtcDate(candidature.magistrat.nominationDate),
      DateOnly.fromInstantInParis(this.clock.now()),
    );
    // the table holds each of them whole or not at all
    const { priorProfession, priorProfessionEndedOn, priorWorkplace, spouseProfession, spouseWorkplace } =
      candidature;

    return {
      magistrat: {
        currentPoste: currentPostes.get(currentPosteId ?? '') ?? null,
        grade,
        name: magistratFullName(candidature.magistrat),
      },
      magistratStatus: magistratStatusOf(candidature.magistratStatus),
      status,
      submittedOn: DateOnly.fromInstantInParis(candidature.submittedAt).toJson(),
      modifiedOn: modifiedOn?.toJson() ?? null,
      withdrawnOn: withdrawnOn?.toJson() ?? null,
      closedOn: closedOn?.toJson() ?? null,
      contact: { email: candidature.contactEmail, phone: candidature.contactPhone },
      spouse:
        spouseProfession !== null && spouseWorkplace !== null
          ? { profession: spouseProfession, workplace: spouseWorkplace }
          : null,
      relatedMagistrats: candidature.relatedMagistrats,
      priorProfession:
        priorProfession !== null && priorWorkplace !== null && priorProfessionEndedOn !== null
          ? {
              profession: priorProfession,
              workplace: priorWorkplace,
              endedOn: DateOnly.fromUtcDate(priorProfessionEndedOn).toJson(),
            }
          : null,
      attachment: candidature.attachmentName === null ? null : { name: candidature.attachmentName },
      comment: candidature.comment,
      appel: candidatureAppelOf(candidature.appel),
      targetPoste: candidatureTargetPosteOf(candidature),
    };
  }
}

export class FoundCandidatureDto extends createZodDto(
  z.object({
    magistrat: z.object({ ...candidatureMagistratGradeAndPosteSchema.shape, name: z.string() }),
    magistratStatus: candidatureMagistratStatusSchema,
    status: candidatureStateSchema,
    submittedOn: dateOnlyJsonSchema,
    /** null while the candidature is as Fondation first received it */
    modifiedOn: dateOnlyJsonSchema.nullable(),
    withdrawnOn: dateOnlyJsonSchema.nullable(),
    /** null for a nomination still to come, today included */
    closedOn: dateOnlyJsonSchema.nullable(),
    /** typed at the deposit: they can differ from those Fondation knows */
    contact: z.object({ email: z.string(), phone: z.string() }),
    spouse: z.object({ profession: z.string(), workplace: z.string() }).nullable(),
    relatedMagistrats: z.array(
      z.object({ firstName: z.string(), lastName: z.string(), relationship: z.string() }),
    ),
    priorProfession: z
      .object({ profession: z.string(), workplace: z.string(), endedOn: dateOnlyJsonSchema })
      .nullable(),
    attachment: z.object({ name: z.string() }).nullable(),
    comment: z.string().nullable(),
    appel: candidatureAppelSchema,
    targetPoste: candidatureTargetPosteSchema,
  }),
) {}
