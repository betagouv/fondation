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
  APPEL_A_CANDIDATURES_TYPES,
  appelACandidaturesTypeOptionOf,
  POSITION_PRECISION_MAX_LENGTH,
  sortedJuridictions,
  TARGET_JURIDICTION_TYPES,
  TARGET_PICKS,
  targetJuridictionOf,
  targetJuridictionTypeInSentenceOf,
  targetJuridictionTypeOptionOf,
} from '../../domain/appel-a-candidatures';
import { generalAppelHeadOf } from '../../domain/appel-a-candidatures-posts';
import { targetPostOptions } from '../../domain/target-position';
import {
  appelACandidaturesTypeSchema,
  courDeCassationChamberSchema,
  targetJuridictionSchema,
  targetJuridictionTypeSchema,
  targetPositionSchema,
} from '../appel-a-candidatures.dto';
import { ProfiledPosts } from '../profiled-posts';

@Injectable()
export class FindAppelACandidaturesFormQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly profiledPosts: ProfiledPosts,
  ) {}

  async handle(): Promise<FoundAppelACandidaturesFormDto> {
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
      generalAppelHeads: TARGET_JURIDICTION_TYPES.map(generalAppelHeadOf),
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
              .map(({ id, lastAppelPublishedOn, precision }) => ({
                id,
                lastAppel: lastAppelPublishedOn && { publishedOn: lastAppelPublishedOn.toJson() },
                precision,
              }))
          : [],
      })),
      types: APPEL_A_CANDIDATURES_TYPES.map(appelACandidaturesTypeOptionOf),
    };
  }
}

export class FoundAppelACandidaturesFormDto extends createZodDto(
  z.object({
    commentMaxLength: z.number().int(),
    dateRange: z.object({ max: z.iso.date(), min: z.iso.date() }),
    /** the heads a general appel may target, one per type of juridiction: both checked on a new appel */
    generalAppelHeads: z.array(targetJuridictionTypeSchema),
    positionPrecisionMaxLength: z.number().int(),
    /** the juridictions a specific appel may target grouped by type */
    targetJuridictionTypes: z.array(
      z.object({
        juridictions: z.array(targetJuridictionSchema),
        type: targetJuridictionTypeSchema,
        typeInSentence: z.string(),
      }),
    ),
    /** the posts of the Cour de cassation an appel may target in the order of the hierarchy */
    targetPositions: z.array(
      z.object({
        chamber: courDeCassationChamberSchema.nullable(),
        /** "Président de la chambre sociale", "Conseiller (profilé)" */
        label: z.string(),
        position: targetPositionSchema,
        profiled: z.boolean(),
        /** the profiled posts an appel or an application still names from the appel published last and without those withdrawn */
        profiledPosts: z.array(
          z.object({
            id: z.uuid(),
            /** null while no published appel names the post */
            lastAppel: z.object({ publishedOn: dateOnlyJsonSchema }).nullable(),
            precision: z.string(),
          }),
        ),
        /** an appel may target the post several times with a precision each: only a profiled post */
        repeatable: z.boolean(),
        /** "conseiller" in "L'appel vise un conseiller chargé de mission" */
        titleInSentence: z.string(),
      }),
    ),
    /** each type with the hint shown under the field and what the agent picks as its target */
    types: z.array(
      z.object({ scope: z.string(), targetPick: z.enum(TARGET_PICKS), type: appelACandidaturesTypeSchema }),
    ),
  }),
) {}
