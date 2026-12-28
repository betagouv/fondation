import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import { applicationStateOf, magistratStatusOf } from '../../domain/listed-application';
import { APPLICATION_APPEL_SELECT, applicationAppelOf, applicationAppelSchema } from '../application-appel';
import { applicationMagistratGradeAndPositionSchema } from '../application-magistrat';
import { applicationMagistratStatusSchema, applicationStateSchema } from '../application-status.dto';
import {
  APPLICATION_TARGET_POSITION_SELECT,
  applicationTargetPositionOf,
  applicationTargetPositionSchema,
} from '../application-target-position';
import { MagistratCurrentPositionFinder } from '../finders/magistrat-current-position.finder';

@Injectable()
export class FindApplicationQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly magistratCurrentPositionFinder: MagistratCurrentPositionFinder,
  ) {}

  async handle(query: { appelId: string; applicationId: string }): Promise<FoundApplicationDto> {
    const application = await this.db.tx.application.findUnique({
      select: {
        appel: { select: APPLICATION_APPEL_SELECT },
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
        ...APPLICATION_TARGET_POSITION_SELECT,
      } satisfies Prisma.ApplicationSelect,
      // an application of another appel is not found, as if the address were typed by hand
      where: { appelId: query.appelId, id: query.applicationId },
    });
    if (!application) throw new NotFoundException();
    const { currentPositionId, grade } = application.magistrat;
    const currentPositions = await this.magistratCurrentPositionFinder.among([currentPositionId]);
    const { closedOn, modifiedOn, status, withdrawnOn } = applicationStateOf(
      application,
      DateOnly.fromOptionalUtcDate(application.magistrat.nominationDate),
      DateOnly.fromInstantInParis(this.clock.now()),
    );
    // the table holds each of them whole or not at all
    const { priorProfession, priorProfessionEndedOn, priorWorkplace, spouseProfession, spouseWorkplace } =
      application;

    return {
      magistrat: {
        currentPosition: currentPositions.get(currentPositionId ?? '') ?? null,
        grade,
        name: magistratFullName(application.magistrat),
      },
      magistratStatus: magistratStatusOf(application.magistratStatus),
      status,
      submittedOn: DateOnly.fromInstantInParis(application.submittedAt).toJson(),
      modifiedOn: modifiedOn?.toJson() ?? null,
      withdrawnOn: withdrawnOn?.toJson() ?? null,
      closedOn: closedOn?.toJson() ?? null,
      contact: { email: application.contactEmail, phone: application.contactPhone },
      spouse:
        spouseProfession !== null && spouseWorkplace !== null
          ? { profession: spouseProfession, workplace: spouseWorkplace }
          : null,
      relatedMagistrats: application.relatedMagistrats,
      priorProfession:
        priorProfession !== null && priorWorkplace !== null && priorProfessionEndedOn !== null
          ? {
              profession: priorProfession,
              workplace: priorWorkplace,
              endedOn: DateOnly.fromUtcDate(priorProfessionEndedOn).toJson(),
            }
          : null,
      attachment: application.attachmentName === null ? null : { name: application.attachmentName },
      comment: application.comment,
      appel: applicationAppelOf(application.appel),
      targetPosition: applicationTargetPositionOf(application),
    };
  }
}

/** the last version of an application, as the magistrat typed it on the CSM website */
export class FoundApplicationDto extends createZodDto(
  z.object({
    magistrat: z.object({ ...applicationMagistratGradeAndPositionSchema.shape, name: z.string() }),
    magistratStatus: applicationMagistratStatusSchema,
    status: applicationStateSchema,
    submittedOn: dateOnlyJsonSchema,
    /** the day of the last change of a deposited application, null while it is as Fondation first received it */
    modifiedOn: dateOnlyJsonSchema.nullable(),
    /** the day of the withdrawal of a withdrawn application, null for a deposited one, closed or not */
    withdrawnOn: dateOnlyJsonSchema.nullable(),
    /**
     * the nomination of the magistrat, in the last LOLFI extraction, that closed the application: after the day of its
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
    /** the vivier of a post shows it: its applications come from several appels */
    appel: applicationAppelSchema,
    /** the vivier of a position of the Cour de cassation shows it: its applications target several posts */
    targetPosition: applicationTargetPositionSchema,
  }),
) {}
