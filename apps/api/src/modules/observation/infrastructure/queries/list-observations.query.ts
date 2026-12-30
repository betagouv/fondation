import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { findMagistratsCurrentPosteRawQuery } from '../../../../generated/prisma/sql';
import { auditionScheduleSchema } from '../../../../utils/audition-schedule';
import { writerOf, writerSchema } from '../../../../utils/user.util';
import { Db } from '../../../framework/database';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import type { RoleEnum } from '../../../shared/role.enum';
import { Observation } from '../../domain/observation';
import { ObservationFollowUp } from '../../domain/observation-follow-up';
import { ObservationFinder } from '../finders/observation.finder';

const ObservationAttachmentSchema = z.object({
  id: z.string(),
  name: z.string(),
  size: z.number().int().nullable(),
  addedAt: z.iso.datetime(),
  addedBy: writerSchema,
});

const ObservationSchema = z.object({
  id: z.string(),
  audition: auditionScheduleSchema.nullable(),
  dateReception: z.string(),
  description: z.string(),
  followUp: z.enum(ObservationFollowUp.enum).nullable(),
  observantObservationsCount: z.number().int(),
  magistrat: z.object({
    id: z.string(),
    firstName: z.string(),
    lastName: z.string(),
    name: z.string(),
    currentPoste: z.string().nullable(),
  }),
  createdBy: z
    .object({
      id: z.string(),
      firstName: z.string(),
      lastName: z.string(),
    })
    .nullable(),
  attachments: z.array(ObservationAttachmentSchema),
  createdAt: z.string(),
  relatedPropositions: z
    .array(
      z.object({
        observationId: z.string(),
        propositionId: z.string(),
        number: z.number().nullable(),
        magistratName: z.string(),
      }),
    )
    .describe(
      'the other propositions of the session the observant observed, most recent reception first, then by proposition number',
    ),
});

export class ObservationDto extends createZodDto(ObservationSchema) {}

export class ListObservationsResponseDto extends createZodDto(
  z.object({
    canManageAttachments: z.boolean().describe('renaming or detaching the attachments, not adding some'),
    observations: z.array(ObservationSchema),
  }),
) {}

@Injectable()
export class ListObservationsQuery {
  constructor(
    private readonly db: Db,
    private readonly observationFinder: ObservationFinder,

    @Inject(forwardRef(() => TransparenceService))
    private readonly transparences: TransparenceService,
  ) {}

  async handle(query: {
    propositionId: string;
    role: RoleEnum;
    sessionId: string;
  }): Promise<ListObservationsResponseDto> {
    const session = await this.transparences.internalGetVisibleSession(query);
    const isPropositionLocked = await this.transparences.internalIsPropositionLocked(query);
    const canEdit = Observation.canEdit({ isArchived: session.isArchived, role: query.role });

    const observations = await this.db.tx.observation.findMany({
      orderBy: { createdAt: 'desc' },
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
        createdAt: true,
        createdByUser: {
          select: {
            firstName: true,
            id: true,
            lastName: true,
          },
        },
        dateReception: true,
        description: true,
        followUp: true,
        id: true,
        magistrat: {
          select: {
            firstName: true,
            id: true,
            lastName: true,
            marriedName: true,
          },
        },
      } satisfies Prisma.ObservationSelect,
      where: { propositionId: query.propositionId, sessionId: query.sessionId },
    });

    const magistratIds = [...new Set(observations.map((obs) => obs.magistrat.id))];
    const postes = magistratIds.length
      ? await this.db.tx.$queryRawTyped(findMagistratsCurrentPosteRawQuery(magistratIds))
      : [];
    const posteByMagistratId = new Map(postes.map((p) => [p.magistratId, p.currentPoste]));
    const auditions = await this.transparences.internalFindSeenObservantAuditions({
      magistratIds,
      role: query.role,
      sessionId: query.sessionId,
    });
    const propositionsByMagistratId = await this.observationFinder.findObservedPropositionsByMagistrat({
      magistratIds,
      sessionId: query.sessionId,
    });

    return {
      canManageAttachments: Observation.canManageAttachments({ canEdit, isPropositionLocked }),
      observations: observations.map((obs) => {
        const propositions = propositionsByMagistratId.get(obs.magistrat.id) ?? [];

        return {
          attachments: obs.attachments.map(({ file }) => ({
            addedAt: file.createdAt.toISOString(),
            addedBy: writerOf(file.createdBy),
            id: file.id,
            name: file.name,
            size: file.sizeInBytes,
          })),
          audition: auditions.get(obs.magistrat.id) ?? null,
          createdAt: obs.createdAt.toISOString(),
          createdBy: obs.createdByUser,
          dateReception: obs.dateReception.toISOString(),
          description: obs.description,
          followUp: obs.followUp,
          id: obs.id,
          magistrat: {
            currentPoste: posteByMagistratId.get(obs.magistrat.id) || null,
            firstName: obs.magistrat.firstName,
            id: obs.magistrat.id,
            lastName: obs.magistrat.lastName,
            name: magistratFullName(obs.magistrat),
          },
          observantObservationsCount: propositions.length,
          relatedPropositions: propositions
            .filter(({ observationId }) => observationId !== obs.id)
            .map((related) => ({
              magistratName: related.proposedMagistratName,
              number: related.number,
              observationId: related.observationId,
              propositionId: related.propositionId,
            })),
        };
      }),
    };
  }
}
