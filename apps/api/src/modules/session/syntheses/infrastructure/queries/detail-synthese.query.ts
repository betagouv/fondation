import { forwardRef, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema } from '../../../../../utils/date-only';
import { isDefined } from '../../../../../utils/is-defined';
import { timeOnlySchema } from '../../../../../utils/time-only';
import { writerOf, writerSchema } from '../../../../../utils/user.util';
import { Db } from '../../../../framework/database';
import { Files } from '../../../../framework/files';
import { FILE_MIME_TYPES, filenameToMimeType } from '../../../../framework/files/mime-type';
import { proposedMagistratName } from '../../../../magistrat/domain/magistrat-name';
import { GradeEnum } from '../../../../shared/grade.enum';
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { isGrade } from '../../../../shared/mappers/grade.mapper';
import { prismaPrioriteEnumToPriorityEnum } from '../../../../shared/mappers/priorite.mapper';
import {
  NominationFileOutcome,
  nominationFileOutcomeLabel,
} from '../../../../shared/nomination-file-outcome.enum';
import {
  AUDITION_REQUIREMENTS,
  expectedRapporteursCount,
} from '../../../../shared/policies/auditioned-position.policy';
import { canScheduleAudition } from '../../../../shared/policies/nomination-file.policies';
import type { Impersonation } from '../../../../shared/policies/personal-content.policies';
import { canReadSynthese, canWriteSynthese } from '../../../../shared/policies/synthese.policies';
import { PriorityEnum } from '../../../../shared/priority.enum';
import type { RoleEnum } from '../../../../shared/role.enum';
import { TransparenceService } from '../../../transparence/infrastructure/transparence.service';
import { Synthese } from '../../domain/synthese';

@Injectable()
export class DetailSyntheseQuery {
  private readonly logger = new Logger(DetailSyntheseQuery.name);

  constructor(
    private readonly db: Db,
    private readonly files: Files,

    @Inject(forwardRef(() => TransparenceService))
    private readonly transparences: TransparenceService,
  ) {}

  private async areRapporteursMissing(query: {
    expectedRapporteursCount: number | null;
    isArchived: boolean;
    nominationFileId: string;
    sessionId: string;
  }): Promise<boolean> {
    if (query.expectedRapporteursCount === null || query.isArchived) return false;

    const affectation = await this.transparences.internalFindRapporteursAffectation(query);
    return !affectation.isLocked && affectation.rapporteursCount < query.expectedRapporteursCount;
  }

  async handle(query: {
    impersonation: Impersonation | undefined;
    nominationFileId: string;
    role: RoleEnum;
    sessionId: string;
    userId: string;
  }): Promise<DetailedSyntheseDto> {
    const session = await this.db.tx.session.findUnique({
      select: {
        archivedAt: true,
        dossierDeNominations: {
          select: {
            biography: true,
            birthDate: true,
            currentPosition: true,
            detectedJuridiction: { select: { typeJur: true } },
            detectedJuridictionId: true,
            detectedMagistrat: { select: { firstName: true, lastName: true, marriedName: true } },
            detectedMagistratId: true,
            detectedTargetedFunctionId: true,
            grade: true,
            lastPositionDate: true,
            missingEvaluation: true,
            name: true,
            observers: true,
            outcome: true,
            outcomeComment: true,
            priorities: true,
            rank: true,
            synthese: {
              select: {
                attachments: {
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
                author: {
                  select: { firstName: true, id: true, lastName: true },
                },
                content: true,
                readers: {
                  select: {
                    user: {
                      select: {
                        firstName: true,
                        id: true,
                        lastName: true,
                      },
                    },
                  },
                },
                screenshots: {
                  select: {
                    file: { select: { id: true, name: true, path: true } },
                  },
                  where: { detachedAt: null },
                },
              },
            },
            targetedGrade: true,
            targetedPosition: true,
          },
          where: { id: query.nominationFileId },
        },
        formation: true,
      } satisfies Prisma.SessionSelect,
      where: { deletedAt: null, id: query.sessionId },
    });

    if (!session || !session.dossierDeNominations || !session.dossierDeNominations.length) {
      throw new NotFoundException();
    }

    const [nominationFile] = session.dossierDeNominations;
    if (!nominationFile) throw new NotFoundException();

    const synthese = nominationFile.synthese;
    if (!synthese) throw new NotFoundException();

    const user = { id: query.userId, impersonation: query.impersonation, role: query.role };
    const readable = canReadSynthese(
      { authorId: synthese.author?.id ?? null, readerIds: synthese.readers.map(({ user }) => user.id) },
      user,
    );
    if (!readable) {
      this.logger.error(
        `Unauthorized access attempt from ${query.userId} to ${query.nominationFileId}`,
        query,
      );
      throw new NotFoundException();
    }

    const audition = await this.transparences.internalFindSeenNominationFileAudition({
      nominationFileId: query.nominationFileId,
      role: query.role,
    });
    const auditionedPosition = {
      ...nominationFile,
      detectedJuridictionType: nominationFile.detectedJuridiction?.typeJur ?? null,
    };
    const canWrite = canWriteSynthese({ authorId: synthese.author?.id ?? null }, user);
    const isNominationFileLocked = await this.transparences.internalIsNominationFileLocked(query);

    return {
      ...audition,
      biography: nominationFile.biography ?? '',
      birthDate: DateOnly.fromOptionalUtcDate(nominationFile.birthDate)?.toJson() ?? null,
      canScheduleAudition: canScheduleAudition(nominationFile, { isArchived: !!session.archivedAt }),
      detectedMagistratId: nominationFile.detectedMagistratId,
      grade: isGrade(nominationFile.grade) ? nominationFile.grade : null,
      isArchived: !!session.archivedAt,
      lastPositionDate: DateOnly.fromOptionalUtcDate(nominationFile.lastPositionDate)?.toJson() ?? null,
      missingEvaluation: nominationFile.missingEvaluation,
      name: proposedMagistratName(nominationFile),
      observers: nominationFile.observers,
      outcome: nominationFile.outcome
        ? {
            comment: NominationFileOutcome.commentSeenBy({
              comment: nominationFile.outcomeComment,
              role: query.role,
            }),
            label: nominationFileOutcomeLabel({
              formation: prismaFormationEnumToFormationEnum(session.formation),
              outcome: nominationFile.outcome,
            }),
            status: NominationFileOutcome.statusOf(nominationFile.outcome),
            value: nominationFile.outcome,
          }
        : null,
      position: nominationFile.currentPosition,
      priorities: nominationFile.priorities.map(prismaPrioriteEnumToPriorityEnum),
      rank: nominationFile.rank,
      rapporteursMissing: await this.areRapporteursMissing({
        expectedRapporteursCount: expectedRapporteursCount(auditionedPosition),
        isArchived: !!session.archivedAt,
        nominationFileId: query.nominationFileId,
        sessionId: query.sessionId,
      }),
      synthese: {
        attachments: synthese.attachments.map(({ file }) => ({
          addedAt: file.createdAt.toISOString(),
          addedBy: writerOf(file.createdBy),
          id: file.id,
          name: file.name,
          size: file.sizeInBytes,
          type: filenameToMimeType(file.name) ?? FILE_MIME_TYPES.bin,
        })),
        author: synthese.author
          ? {
              firstName: synthese.author.firstName,
              id: synthese.author.id,
              lastName: synthese.author.lastName,
            }
          : null,
        canManageAttachments: Synthese.canManageAttachments({ canWrite, isNominationFileLocked }),
        canWrite,
        content: synthese.content,
        readers: synthese.readers.map(({ user }) => ({
          firstName: user.firstName,
          id: user.id,
          lastName: user.lastName,
        })),
        screenshots: await this.files
          .getPublicUrls(synthese.screenshots.map(({ file }) => file.id))
          .then((urls) => {
            const byId = new Map(synthese.screenshots.map(({ file }) => [file.id, file]));

            return Object.entries(urls)
              .map(([id, url]) => {
                const file = byId.get(id);
                if (!file) return null;
                return {
                  id: file.id,
                  name: file.name,
                  type: filenameToMimeType(file.name) ?? FILE_MIME_TYPES.bin,
                  url: url.toString(),
                };
              })
              .filter(isDefined);
          }),
      },
      targetedGrade: isGrade(nominationFile.targetedGrade) ? nominationFile.targetedGrade : null,
      targetedPosition: nominationFile.targetedPosition,
    };
  }
}

export class DetailedSyntheseDto extends createZodDto(
  z.object({
    isArchived: z.boolean(),
    name: z.string().nullable(),
    detectedMagistratId: z.string().nullable(),
    rank: z.string().nullable(),
    birthDate: dateOnlyJsonSchema.nullable(),
    auditionDate: dateOnlyJsonSchema.nullable(),
    auditionRequired: z.boolean(),
    auditionRequirement: z.enum(AUDITION_REQUIREMENTS).nullable(),
    auditionTime: timeOnlySchema.nullable(),
    canScheduleAudition: z.boolean(),
    rapporteursMissing: z.boolean(),
    missingEvaluation: z.boolean(),
    grade: z.enum(GradeEnum).nullable(),
    position: z.string().nullable(),
    targetedGrade: z.enum(GradeEnum).nullable(),
    targetedPosition: z.string().nullable(),
    priorities: z.array(z.enum(PriorityEnum)),
    biography: z.string(),
    lastPositionDate: dateOnlyJsonSchema.nullable(),

    observers: z.array(z.string()),

    outcome: z
      .object({
        value: z.enum(NominationFileOutcome.enum),
        label: z.string(),
        comment: z.string().nullable(),
        status: z.enum(NominationFileOutcome.statuses),
      })
      .nullable(),

    synthese: z.object({
      canManageAttachments: z.boolean().describe('renaming or detaching the files, not adding some'),
      canWrite: z.boolean(),
      content: z.string(),
      author: z.object({ id: z.string(), firstName: z.string(), lastName: z.string() }).nullable(),
      attachments: z.array(
        z.object({
          addedAt: z.iso.datetime(),
          addedBy: writerSchema,
          id: z.string(),
          name: z.string(),
          size: z.number().int().nullable(),
          type: z.string(),
        }),
      ),
      screenshots: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          type: z.string(),
          url: z.url(),
        }),
      ),
      readers: z.array(
        z.object({
          id: z.string(),
          firstName: z.string(),
          lastName: z.string(),
        }),
      ),
    }),
  }),
) {}
