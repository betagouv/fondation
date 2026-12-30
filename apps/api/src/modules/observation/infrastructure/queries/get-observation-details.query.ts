import { forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { auditionScheduleSchema } from '../../../../utils/audition-schedule';
import { buildMagistratLolfiUrl } from '../../../../utils/build-magistrat-lolfi-url';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { isDefined } from '../../../../utils/is-defined';
import { privateContentSchema } from '../../../../utils/personal-content';
import { writerOf, writerSchema } from '../../../../utils/user.util';
import { Db } from '../../../framework/database';
import { Files } from '../../../framework/files';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import type { Impersonation } from '../../../shared/policies/personal-content.policies';
import type { RoleEnum } from '../../../shared/role.enum';
import { ObservantAudition, UNSCHEDULABLE_REASONS } from '../../domain/observant-audition';
import { Observation } from '../../domain/observation';
import { ObservationFollowUp } from '../../domain/observation-follow-up';
import { ObservationFinder } from '../finders/observation.finder';

@Injectable()
export class GetObservationDetailsQuery {
  constructor(
    private readonly db: Db,
    private readonly files: Files,
    private readonly observationFinder: ObservationFinder,

    @Inject(forwardRef(() => TransparenceService))
    private readonly transparences: TransparenceService,
  ) {}

  async handle(query: {
    impersonation: Impersonation | undefined;
    observationId: string;
    propositionId: string;
    role: RoleEnum;
    sessionId: string;
    userId: string;
  }): Promise<GetObservationDetailsResponseDto> {
    return this.db.withTransaction(async () => {
      const session = await this.transparences.internalGetVisibleSession(query);

      const observation = await this.db.tx.observation.findUnique({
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
          dateReception: true,
          description: true,
          followUp: true,
          followUpComment: true,
          id: true,
          magistrat: {
            select: {
              careerHistory: true,
              externalId: true,
              firstName: true,
              id: true,
              lastName: true,
              marriedName: true,
            },
          },
          membreComments: {
            select: {
              comment: true,
              screenshots: {
                select: {
                  file: {
                    select: {
                      id: true,
                      name: true,
                    },
                  },
                },
                where: { detachedAt: null },
              },
            },
            take: 1,
            where: { userId: query.userId },
          },
        } satisfies Prisma.ObservationSelect,
        where: {
          id: query.observationId,
          propositionId: query.propositionId,
          sessionId: query.sessionId,
        },
      });

      if (!observation || !observation.magistrat) {
        throw new NotFoundException();
      }

      const propositionsByObservant = await this.observationFinder.findObservedPropositionsByMagistrat({
        magistratIds: [observation.magistrat.id],
        sessionId: query.sessionId,
      });
      const observantPropositions = propositionsByObservant.get(observation.magistrat.id) ?? [];
      const relatedPropositions = observantPropositions.filter(
        ({ observationId }) => observationId !== observation.id,
      );
      const relatedPropositionIds = relatedPropositions.map(({ propositionId }) => propositionId);
      const propositionsById = await this.transparences.internalFindPropositionsByIds({
        propositionIds: [query.propositionId],
      });
      const observedProposition = propositionsById.get(query.propositionId);
      if (!observedProposition) throw new NotFoundException();

      const rapporteurs = await this.transparences.internalFindPublishedRapporteurs({
        propositionIds: [query.propositionId],
      });
      const rapporteurIds = (rapporteurs.get(query.propositionId) ?? []).map(({ id }) => id);

      const observedPropositions = await this.transparences.internalFindAuditionStates({
        propositionIds: [query.propositionId, ...relatedPropositionIds],
        sessionId: query.sessionId,
      });
      const isPropositionLocked = await this.transparences.internalIsPropositionLocked(query);
      const canEdit = Observation.canEdit({ isArchived: session.isArchived, role: query.role });
      const auditions = await this.transparences.internalFindSeenObservantAuditions({
        magistratIds: [observation.magistrat.id],
        role: query.role,
        sessionId: query.sessionId,
      });

      return {
        attachments: observation.attachments.map(({ file }) => ({
          addedAt: file.createdAt.toISOString(),
          addedBy: writerOf(file.createdBy),
          id: file.id,
          name: file.name,
          size: file.sizeInBytes,
        })),
        // mutations refuse a session that is not open: ObservationRepository.findById, ObservationFinder
        canComment:
          !session.isArchived &&
          Observation.canComment({ impersonation: query.impersonation, rapporteurIds, userId: query.userId }),
        canEdit,
        canManageAttachments: Observation.canManageAttachments({ canEdit, isPropositionLocked }),
        description: observation.description,
        followUp: observation.followUp,
        followUpComment: observation.followUpComment,
        id: observation.id,
        isArchived: session.isArchived,
        membreComment: await this.membreCommentOf(observation.membreComments, {
          impersonation: query.impersonation,
          rapporteurIds,
          userId: query.userId,
        }),
        observant: {
          audition: auditions.get(observation.magistrat.id) ?? null,
          auditionScheduling: ObservantAudition.unschedulableReason(observedPropositions) ?? 'SCHEDULABLE',
          biography: observation.magistrat.careerHistory,
          externalUrl: buildMagistratLolfiUrl(observation.magistrat.externalId),
          id: observation.magistrat.id,
          name: magistratFullName(observation.magistrat),
        },
        observedMagistrat: {
          detectedMagistratId: observedProposition.detectedMagistratId,
          name: observedProposition.name,
          proposedPoste: observedProposition.targetedPoste,
        },
        receptionDate: DateOnly.fromUtcDate(observation.dateReception).toJson(),
        relatedPropositions: relatedPropositions.map((related) => ({
          magistratName: related.proposedMagistratName,
          number: related.number,
          observationDate: DateOnly.fromUtcDate(related.dateReception).toJson(),
          observationId: related.observationId,
          proposedPoste: related.proposedPoste,
          propositionId: related.propositionId,
        })),
      };
    });
  }

  private async membreCommentOf(
    comments: readonly { comment: string; screenshots: readonly { file: { id: string; name: string } }[] }[],
    reader: {
      impersonation: Impersonation | undefined;
      rapporteurIds: readonly string[];
      userId: string;
    },
  ): Promise<z.infer<typeof MembreCommentSchema> | null> {
    const [comment] = comments;
    const visibility = Observation.membreCommentVisibility(reader, { exists: !!comment });
    if (visibility === 'PRIVATE') return { visibility };
    if (!visibility || !comment) return null;

    return {
      comment: comment.comment,
      screenshots: await this.withUrls(comment.screenshots.map(({ file }) => file)),
      visibility: 'VISIBLE',
    };
  }

  private async withUrls<T extends { id: string }>(files: readonly T[]): Promise<(T & { url: string })[]> {
    const byId = new Map(files.map((file) => [file.id, file] as const));
    const ids = Array.from(byId.keys());

    const urls = await this.files.getPublicUrls(ids);
    return Object.entries(urls)
      .map(([id, url]) => {
        const screenshot = byId.get(id);
        if (!screenshot) return null;

        return { ...screenshot, url: url.toString() };
      })
      .filter(isDefined);
  }
}

const ObservationAttachmentSchema = z.object({
  id: z.string(),
  name: z.string(),
  size: z.number().int().nullable(),
  addedAt: z.iso.datetime(),
  addedBy: writerSchema,
});

const ScreenshotSchema = z.object({
  id: z.string(),
  name: z.string(),
});

const MembreCommentSchema = z.discriminatedUnion('visibility', [
  privateContentSchema,
  z.object({
    visibility: z.literal('VISIBLE'),
    comment: z.string(),
    screenshots: z.array(ScreenshotSchema.safeExtend({ url: z.url() })),
  }),
]);

const RelatedPropositionSchema = z.object({
  observationId: z.string(),
  propositionId: z.string(),
  number: z.number().nullable(),
  magistratName: z.string(),
  proposedPoste: z.string().nullable(),
  observationDate: dateOnlyJsonSchema,
});

export class GetObservationDetailsResponseDto extends createZodDto(
  z.object({
    id: z.string(),
    canEdit: z.boolean(),
    canManageAttachments: z.boolean().describe('renaming or detaching the attachments, not adding some'),
    canComment: z.boolean(),
    isArchived: z.boolean(),
    receptionDate: dateOnlyJsonSchema,
    observant: z.object({
      id: z.string(),
      name: z.string(),
      biography: z.string().nullable(),
      audition: auditionScheduleSchema.nullable(),
      auditionScheduling: z.enum(['SCHEDULABLE', ...UNSCHEDULABLE_REASONS]),
      externalUrl: z.url(),
    }),
    observedMagistrat: z.object({
      name: z.string(),
      proposedPoste: z.string().nullable(),
      detectedMagistratId: z.string().nullable(),
    }),
    description: z.string(),
    followUp: z.enum(ObservationFollowUp.enum).nullable(),
    followUpComment: z.string().nullable(),
    attachments: z.array(ObservationAttachmentSchema),
    relatedPropositions: z.array(RelatedPropositionSchema),
    membreComment: MembreCommentSchema.nullable(),
  }),
) {}
