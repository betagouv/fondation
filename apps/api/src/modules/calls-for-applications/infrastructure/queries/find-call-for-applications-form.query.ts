import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { COMMENT_MAX_LENGTH } from '../../../../utils/comment';
import { dateOnlyJsonSchema, TYPED_DATE_RANGE } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { HEADED_BY_CSM_COURT_TYPE_IDS, isOpenCourtHeadedByCsm } from '../../../shared/court';
import {
  CALL_FOR_APPLICATIONS_TYPES,
  callForApplicationsTypeOptionOf,
  POSITION_PRECISION_MAX_LENGTH,
  sortedCourts,
  TARGET_COURT_TYPES,
  TARGET_PICKS,
  targetCourtOf,
  targetCourtTypeInSentenceOf,
  targetCourtTypeOptionOf,
} from '../../domain/call-for-applications';
import { generalCallHeadOf } from '../../domain/call-for-applications-posts';
import { targetPostOptions } from '../../domain/target-position';
import {
  callForApplicationsTypeSchema,
  courtOfCassationChamberSchema,
  targetCourtSchema,
  targetCourtTypeSchema,
  targetPositionSchema,
} from '../call-for-applications.dto';
import { ProfiledPosts } from '../profiled-posts';

@Injectable()
export class FindCallForApplicationsFormQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly profiledPosts: ProfiledPosts,
  ) {}

  async handle(): Promise<FoundCallForApplicationsFormDto> {
    const courts = await this.db.tx.jurisdiction.findMany({
      select: {
        codejur: true,
        dateSuppression: true,
        libelle: true,
        typeJur: true,
        ville_jur: true,
      } satisfies Prisma.JurisdictionSelect,
      where: { typeJur: { in: [...HEADED_BY_CSM_COURT_TYPE_IDS] } },
    });
    const profiledPosts = await this.profiledPosts.suggested();
    const now = this.clock.now();
    const targetable = sortedCourts(courts.filter((court) => isOpenCourtHeadedByCsm(court, now))).map(
      targetCourtOf,
    );

    return {
      commentMaxLength: COMMENT_MAX_LENGTH,
      dateRange: TYPED_DATE_RANGE,
      generalCallHeads: TARGET_COURT_TYPES.map(generalCallHeadOf),
      positionPrecisionMaxLength: POSITION_PRECISION_MAX_LENGTH,
      targetCourtTypes: TARGET_COURT_TYPES.map((type) => ({
        courts: targetable.filter((court) => court.type === type),
        type: targetCourtTypeOptionOf(type),
        typeInSentence: targetCourtTypeInSentenceOf(type),
      })),
      targetPositions: targetPostOptions().map((option) => ({
        ...option,
        profiledPosts: option.profiled
          ? profiledPosts
              .filter(({ position }) => position === option.position.id)
              .map(({ id, lastCallPublishedOn, precision }) => ({
                id,
                lastCall: lastCallPublishedOn && { publishedOn: lastCallPublishedOn.toJson() },
                precision,
              }))
          : [],
      })),
      types: CALL_FOR_APPLICATIONS_TYPES.map(callForApplicationsTypeOptionOf),
    };
  }
}

export class FoundCallForApplicationsFormDto extends createZodDto(
  z.object({
    commentMaxLength: z.number().int(),
    dateRange: z.object({ max: z.iso.date(), min: z.iso.date() }),
    /** the heads a general call may target, one per type of court: both checked on a new call */
    generalCallHeads: z.array(targetCourtTypeSchema),
    positionPrecisionMaxLength: z.number().int(),
    /** the courts a specific call may target grouped by type */
    targetCourtTypes: z.array(
      z.object({
        courts: z.array(targetCourtSchema),
        type: targetCourtTypeSchema,
        typeInSentence: z.string(),
      }),
    ),
    /** the posts of the Cour de cassation a call may target in the order of the hierarchy */
    targetPositions: z.array(
      z.object({
        chamber: courtOfCassationChamberSchema.nullable(),
        /** "Président de la chambre sociale", "Conseiller (profilé)" */
        label: z.string(),
        position: targetPositionSchema,
        profiled: z.boolean(),
        /** the profiled posts a call or an application still names from the call published last and without those withdrawn */
        profiledPosts: z.array(
          z.object({
            id: z.uuid(),
            /** null while no published call names the post */
            lastCall: z.object({ publishedOn: dateOnlyJsonSchema }).nullable(),
            precision: z.string(),
          }),
        ),
        /** a call may target the post several times with a precision each: only a profiled post */
        repeatable: z.boolean(),
        /** "conseiller" in "L'appel vise un conseiller chargé de mission" */
        titleInSentence: z.string(),
      }),
    ),
    /** each type with the hint shown under the field and what the agent picks as its target */
    types: z.array(
      z.object({ scope: z.string(), targetPick: z.enum(TARGET_PICKS), type: callForApplicationsTypeSchema }),
    ),
  }),
) {}
