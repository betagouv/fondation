import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { lastChangeSchema, writerOf } from '../../../../utils/user.util';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import { CANDIDATURE_SG_COMMENT_MAX_LENGTH } from '../../domain/candidature-sg-comment';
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
        sgComment: {
          select: {
            author: { select: { firstName: true, id: true, lastName: true } },
            comment: true,
            updatedAt: true,
          },
        },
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
    const { sgComment } = candidature;

    return {
      appel: candidatureAppelOf(candidature.appel),
      attachment: candidature.attachmentName === null ? null : { name: candidature.attachmentName },
      closedOn: closedOn?.toJson() ?? null,
      comment: candidature.comment,
      contact: { email: candidature.contactEmail, phone: candidature.contactPhone },
      magistrat: {
        currentPoste: currentPostes.get(currentPosteId ?? '') ?? null,
        grade,
        name: magistratFullName(candidature.magistrat),
      },
      magistratStatus: magistratStatusOf(candidature.magistratStatus),
      modifiedOn: modifiedOn?.toJson() ?? null,
      priorProfession:
        priorProfession !== null && priorWorkplace !== null && priorProfessionEndedOn !== null
          ? {
              endedOn: DateOnly.fromUtcDate(priorProfessionEndedOn).toJson(),
              profession: priorProfession,
              workplace: priorWorkplace,
            }
          : null,
      relatedMagistrats: candidature.relatedMagistrats,
      sgComment: {
        comment: sgComment?.comment ?? null,
        lastChange: sgComment && {
          at: sgComment.updatedAt.toISOString(),
          by: writerOf(sgComment.author),
        },
        maxLength: CANDIDATURE_SG_COMMENT_MAX_LENGTH,
      },
      spouse:
        spouseProfession !== null && spouseWorkplace !== null
          ? { profession: spouseProfession, workplace: spouseWorkplace }
          : null,
      status,
      submittedOn: DateOnly.fromInstantInParis(candidature.submittedAt).toJson(),
      targetPoste: candidatureTargetPosteOf(candidature),
      withdrawnOn: withdrawnOn?.toJson() ?? null,
    };
  }
}

export class FoundCandidatureDto extends createZodDto(
  z.object({
    appel: candidatureAppelSchema,
    attachment: z.object({ name: z.string() }).nullable(),
    /** null for a nomination still to come, today included */
    closedOn: dateOnlyJsonSchema.nullable(),
    /** typed by the magistrat on the website */
    comment: z.string().nullable(),
    /** typed at the deposit: they can differ from those Fondation knows */
    contact: z.object({ email: z.string(), phone: z.string() }),
    magistrat: z.object({ ...candidatureMagistratGradeAndPosteSchema.shape, name: z.string() }),
    magistratStatus: candidatureMagistratStatusSchema,
    /** null while the candidature is as Fondation first received it */
    modifiedOn: dateOnlyJsonSchema.nullable(),
    priorProfession: z
      .object({ endedOn: dateOnlyJsonSchema, profession: z.string(), workplace: z.string() })
      .nullable(),
    relatedMagistrats: z.array(
      z.object({ firstName: z.string(), lastName: z.string(), relationship: z.string() }),
    ),
    sgComment: z.object({
      comment: z.string().nullable(),
      lastChange: lastChangeSchema.nullable(),
      maxLength: z.number().int(),
    }),
    spouse: z.object({ profession: z.string(), workplace: z.string() }).nullable(),
    status: candidatureStateSchema,
    submittedOn: dateOnlyJsonSchema,
    targetPoste: candidatureTargetPosteSchema,
    withdrawnOn: dateOnlyJsonSchema.nullable(),
  }),
) {}
