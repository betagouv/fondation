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
import { candidatureMagistratGradeAndPositionSchema } from '../candidature-magistrat';
import { candidatureMagistratStatusSchema, candidatureStateSchema } from '../candidature-status.dto';
import {
  CANDIDATURE_TARGET_POSITION_SELECT,
  candidatureTargetPositionOf,
  candidatureTargetPositionSchema,
} from '../candidature-target-position';
import { MagistratCurrentPositionFinder } from '../finders/magistrat-current-position.finder';

@Injectable()
export class FindCandidatureQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly magistratCurrentPositionFinder: MagistratCurrentPositionFinder,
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
            currentPositionId: true,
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
        ...CANDIDATURE_TARGET_POSITION_SELECT,
      } satisfies Prisma.CandidatureSelect,
      // a candidature of another appel is not found, as if the address were typed by hand
      where: { appelId: query.appelId, id: query.candidatureId },
    });
    if (!candidature) throw new NotFoundException();
    const { currentPositionId, grade } = candidature.magistrat;
    const currentPositions = await this.magistratCurrentPositionFinder.among([currentPositionId]);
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
        currentPosition: currentPositions.get(currentPositionId ?? '') ?? null,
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
      targetPosition: candidatureTargetPositionOf(candidature),
    };
  }
}

/** the last version of a candidature, as the magistrat typed it on the CSM website */
export class FoundCandidatureDto extends createZodDto(
  z.object({
    magistrat: z.object({ ...candidatureMagistratGradeAndPositionSchema.shape, name: z.string() }),
    magistratStatus: candidatureMagistratStatusSchema,
    status: candidatureStateSchema,
    submittedOn: dateOnlyJsonSchema,
    /** the day of the last change of a deposited candidature, null while it is as Fondation first received it */
    modifiedOn: dateOnlyJsonSchema.nullable(),
    /** the day of the withdrawal of a withdrawn candidature, null for a deposited one, closed or not */
    withdrawnOn: dateOnlyJsonSchema.nullable(),
    /**
     * the nomination of the magistrat, in the last LOLFI extraction, that closed the candidature: after the day of its
     * deposit and before today. Null otherwise, a nomination still to come included
     */
    closedOn: dateOnlyJsonSchema.nullable(),
    /** typed at the deposit: they can differ from those Fondation knows */
    contact: z.object({ email: z.string(), phone: z.string() }),
    spouse: z.object({ profession: z.string(), workplace: z.string() }).nullable(),
    /** in the order the magistrat typed them */
    relatedMagistrats: z.array(
      z.object({ firstName: z.string(), lastName: z.string(), relationship: z.string() }),
    ),
    priorProfession: z
      .object({ profession: z.string(), workplace: z.string(), endedOn: dateOnlyJsonSchema })
      .nullable(),
    /** the name the last version gives the file, null without any */
    attachment: z.object({ name: z.string() }).nullable(),
    comment: z.string().nullable(),
    /** the vivier of a post shows it: its candidatures come from several appels */
    appel: candidatureAppelSchema,
    /** the vivier of a position of the Cour de cassation shows it: its candidatures target several posts */
    targetPosition: candidatureTargetPositionSchema,
  }),
) {}
