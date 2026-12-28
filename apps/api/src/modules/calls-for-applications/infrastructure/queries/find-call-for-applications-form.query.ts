import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { COMMENT_MAX_LENGTH } from '../../../../utils/comment';
import { dateOnlyJsonSchema, TYPED_DATE_RANGE } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import {
  HEADED_BY_CSM_JURIDICTION_TYPE_IDS,
  isOpenJuridictionHeadedByCsm,
} from '../../../shared/juridiction';
import {
  CALL_FOR_APPLICATIONS_TYPES,
  callForApplicationsTypeOptionOf,
  POSITION_PRECISION_MAX_LENGTH,
  sortedJuridictions,
  TARGET_JURIDICTION_TYPES,
  TARGET_PICKS,
  targetJuridictionOf,
  targetJuridictionTypeInSentenceOf,
  targetJuridictionTypeOptionOf,
} from '../../domain/call-for-applications';
import { generalCallHeadOf } from '../../domain/call-for-applications-posts';
import { targetPostOptions } from '../../domain/target-position';
import {
  callForApplicationsTypeSchema,
  courDeCassationChamberSchema,
  targetJuridictionSchema,
  targetJuridictionTypeSchema,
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
    const juridictions = await this.db.tx.juridiction.findMany({
      select: {
        codejur: true,
        dateSuppression: true,
        libelle: true,
        typeJur: true,
        ville_jur: true,
      } satisfies Prisma.JuridictionSelect,
      where: { typeJur: { in: [...HEADED_BY_CSM_JURIDICTION_TYPE_IDS] } },
    });
    const profiledPosts = await this.profiledPosts.suggested();
    const now = this.clock.now();
    const targetable = sortedJuridictions(
      juridictions.filter((juridiction) => isOpenJuridictionHeadedByCsm(juridiction, now)),
    ).map(targetJuridictionOf);

    return {
      commentMaxLength: COMMENT_MAX_LENGTH,
      dateRange: TYPED_DATE_RANGE,
      generalCallHeads: TARGET_JURIDICTION_TYPES.map(generalCallHeadOf),
      positionPrecisionMaxLength: POSITION_PRECISION_MAX_LENGTH,
      targetJuridictionTypes: TARGET_JURIDICTION_TYPES.map((type) => ({
        juridictions: targetable.filter((juridiction) => juridiction.type === type),
        type: targetJuridictionTypeOptionOf(type),
        typeInSentence: targetJuridictionTypeInSentenceOf(type),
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
    /** the heads a general call may target, one per type of juridiction: both checked on a new call */
    generalCallHeads: z.array(targetJuridictionTypeSchema),
    positionPrecisionMaxLength: z.number().int(),
    /** the juridictions a specific call may target grouped by type */
    targetJuridictionTypes: z.array(
      z.object({
        juridictions: z.array(targetJuridictionSchema),
        type: targetJuridictionTypeSchema,
        typeInSentence: z.string(),
      }),
    ),
    /** the posts of the Cour de cassation a call may target in the order of the hierarchy */
    targetPositions: z.array(
      z.object({
        chamber: courDeCassationChamberSchema.nullable(),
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
