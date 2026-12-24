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
        presidentDeSeanceId: true,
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
      id: version.ordreDuJourId,
      session: { id: version.ordreDuJour.sessionId },
      status: version.status,
      outdated: version.outdated,
      outdatedPropositions: version._count.nominationFiles,
      hasValidatedVersion,
      canDiscardDraft: canDiscardDraft({ ...changes, hasValidatedVersion }),
      canValidate: canValidateDocument({ isValidated: version.status === 'VALIDATED' }),
      draftChangesBy: changes.changesBy,
      draft: draftTrace(version),
      validation: traceOf(published?.validatedAt, published?.validator),
      presidentDeSeanceId: version.presidentDeSeanceId,
      isManuallyEdited: version.isManuallyEdited,
      date: DateOnly.fromUtcDate(version.date).toJson(),
      sessionMeetingDate: DateOnly.fromUtcDate(version.sessionMeetingDate).toJson(),
    };
  }
}

export class DetailedOrdreDuJourMetadata extends createZodDto(
  z.object({
    id: z.string(),
    session: z.object({ id: z.string() }),
    status: z.enum(['DRAFT', 'VALIDATED']),
    /** another text is proposed for at least one of its blocks, and waits for the reader's call */
    outdated: z.boolean(),
    /** zero while the introduction or the conclusion is the one waiting */
    outdatedPropositions: z.number().int(),
    hasValidatedVersion: z.boolean(),
    canDiscardDraft: z.boolean(),
    canValidate: z.boolean(),
    draftChangesBy: draftChangesBySchema,
    draft: draftTraceSchema,
    validation: traceSchema,
    presidentDeSeanceId: z.string().nullable(),
    isManuallyEdited: z.boolean(),
    date: dateOnlyJsonSchema,
    sessionMeetingDate: dateOnlyJsonSchema,
  }),
) {}
