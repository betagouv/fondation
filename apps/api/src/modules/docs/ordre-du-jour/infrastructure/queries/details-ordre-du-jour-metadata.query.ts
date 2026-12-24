import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { dateOnlyJsonSchema } from '../../../../../utils/date-only';
import { DateOnly } from '../../../../../utils/date-only';
import { isDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';
import { canDiscardDraft, canValidateDocument } from '../../../shared/domain/document.policies';
import {
  DRAFT_TRACE_SELECT,
  draftTrace,
  draftTraceSchema,
  VALIDATION_TRACE_SELECT,
  traceOf,
  traceSchema,
} from '../../../shared/infrastructure/document-trace';
import { draftChanges, draftChangesBySchema } from '../../../shared/infrastructure/draft-changes-by';
import { OrdreDuJourVersionFinder } from '../finders/ordre-du-jour-version.finder';

@Injectable()
export class DetailsOrdreDuJourMetadataQuery {
  constructor(
    private readonly db: Db,
    private readonly ordreDuJourVersionFinder: OrdreDuJourVersionFinder,
  ) {}

  @Transactional()
  async handle(query: { ordreDuJourId: string }): Promise<DetailedOrdreDuJourMetadata> {
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: query.ordreDuJourId });
    const publishedId = await this.ordreDuJourVersionFinder.published({ ordreDuJourId: query.ordreDuJourId });

    const version = await this.db.tx.ordreDuJourVersion.findUnique({
      select: {
        ...DRAFT_TRACE_SELECT,
        _count: { select: { nominationFiles: { where: { htmlOutdated: true } } } },
        chairmanId: true,
        createdBy: true,
        date: true,
        isManuallyEdited: true,
        ordreDuJour: { select: { sessionId: true } },
        ordreDuJourId: true,
        outdated: true,
        sessionMeetingDate: true,
        status: true,
        updatedBy: true,
      } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { id: versionId },
    });

    if (!version) throw new NotFoundException();

    const published = publishedId
      ? await this.db.tx.ordreDuJourVersion.findUnique({
          select: VALIDATION_TRACE_SELECT satisfies Prisma.OrdreDuJourVersionSelect,
          where: { id: publishedId },
        })
      : null;

    const changes = draftChanges(version);
    const hasValidatedVersion = isDefined(publishedId);

    return {
      canDiscardDraft: canDiscardDraft({ ...changes, hasValidatedVersion }),
      canValidate: canValidateDocument({ isValidated: version.status === 'VALIDATED' }),
      chairmanId: version.chairmanId,
      date: DateOnly.fromUtcDate(version.date).toJson(),
      draft: draftTrace(version),
      draftChangesBy: changes.changesBy,
      hasValidatedVersion,
      id: version.ordreDuJourId,
      isManuallyEdited: version.isManuallyEdited,
      outdated: version.outdated,
      outdatedPropositions: version._count.nominationFiles,
      session: { id: version.ordreDuJour.sessionId },
      sessionMeetingDate: DateOnly.fromUtcDate(version.sessionMeetingDate).toJson(),
      status: version.status,
      validation: traceOf(published?.validatedAt, published?.validator),
    };
  }
}

export class DetailedOrdreDuJourMetadata extends createZodDto(
  z.object({
    canDiscardDraft: z.boolean(),
    canValidate: z.boolean(),
    chairmanId: z.string().nullable(),
    date: dateOnlyJsonSchema,
    draft: draftTraceSchema,
    draftChangesBy: draftChangesBySchema,
    hasValidatedVersion: z.boolean(),
    id: z.string(),
    isManuallyEdited: z.boolean(),
    /** another text is proposed for at least one of its blocks, and waits for the reader's call */
    outdated: z.boolean(),
    /** zero while the introduction or the conclusion is the one waiting */
    outdatedPropositions: z.number().int(),
    session: z.object({ id: z.string() }),
    sessionMeetingDate: dateOnlyJsonSchema,
    status: z.enum(['DRAFT', 'VALIDATED']),
    validation: traceSchema,
  }),
) {}
