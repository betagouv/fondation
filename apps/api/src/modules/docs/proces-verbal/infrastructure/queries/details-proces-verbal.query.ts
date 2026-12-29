import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema } from '../../../../../utils/date-only';
import { isDefined } from '../../../../../utils/is-defined';
import { dateToTimeOnly, timeOnlySchema } from '../../../../../utils/time-only';
import { Db } from '../../../../framework/database';
import { DOC_SYSTEM_UPDATE_CAUSES } from '../../../shared/domain/doc-system-update-cause';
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
import { ProcesVerbalVersionFinder } from '../finders/proces-verbal-version.finder';

@Injectable()
export class DetailsProcesVerbalQuery {
  constructor(
    private readonly db: Db,
    private readonly procesVerbalVersionFinder: ProcesVerbalVersionFinder,
  ) {}

  @Transactional()
  async handle(query: { procesVerbalId: string }): Promise<DetailedProcesVerbalMetadataDto> {
    const versionId = await this.procesVerbalVersionFinder.latest({
      procesVerbalId: query.procesVerbalId,
    });
    const version = await this.db.tx.procesVerbalVersion.findUnique({
      select: {
        ...DRAFT_TRACE_SELECT,
        _count: {
          select: {
            nominationFiles: { where: { OR: [{ htmlOutdated: true }, { noteOutdatedBy: { not: null } }] } },
          },
        },
        createdBy: true,
        hasRenunciation: true,
        isManuallyEdited: true,
        justiceDepartmentContactId: true,
        membres: { select: { isAbsent: true, membreId: true } },
        outdated: true,
        presidentDeSeanceId: true,
        procesVerbal: { select: { id: true, ordreDuJour: { select: { id: true, sessionId: true } } } },
        secretaireDeSeanceId: true,
        sessionMeetingDate: true,
        sessionMeetingEndingTime: true,
        sessionMeetingStartingTime: true,
        status: true,
        updatedBy: true,
      } satisfies Prisma.ProcesVerbalVersionSelect,
      where: { id: versionId },
    });

    // a procès-verbal belongs to the session of its ordre du jour: without one, no session shows it
    const ordreDuJour = version?.procesVerbal.ordreDuJour;
    if (!version || !ordreDuJour) throw new NotFoundException();
    const procesVerbal = { ...version, ...version.procesVerbal };
    const publishedId = await this.procesVerbalVersionFinder.published({
      procesVerbalId: query.procesVerbalId,
    });

    const published = publishedId
      ? await this.db.tx.procesVerbalVersion.findUnique({
          select: {
            ...VALIDATION_TRACE_SELECT,
            skippedUpdates: { orderBy: { at: 'asc' }, select: { cause: true } },
          } satisfies Prisma.ProcesVerbalVersionSelect,
          where: { id: publishedId },
        })
      : null;

    const changes = draftChanges(version);
    const hasValidatedVersion = isDefined(publishedId);

    return {
      id: procesVerbal.id,
      outdated: version.outdated,
      outdatedPropositions: version._count.nominationFiles,
      hasRenunciation: procesVerbal.hasRenunciation,
      ordreDuJourId: ordreDuJour.id,
      session: { id: ordreDuJour.sessionId },
      absentMembres: procesVerbal.membres.flatMap((membre) =>
        membre.isAbsent && membre.membreId ? [membre.membreId] : [],
      ),
      recordedMembres: procesVerbal.membres.flatMap(({ membreId }) => (membreId ? [membreId] : [])),
      presidentDeSeanceId: procesVerbal.presidentDeSeanceId,
      secretaireDeSeanceId: procesVerbal.secretaireDeSeanceId,
      justiceDepartmentContactId: procesVerbal.justiceDepartmentContactId?.toString() ?? null,
      isManuallyEdited: procesVerbal.isManuallyEdited,
      hasValidatedVersion,
      canDiscardDraft: canDiscardDraft({ ...changes, hasValidatedVersion }),
      canValidate: canValidateDocument({ isValidated: version.status === 'VALIDATED' }),
      draftChangesBy: changes.changesBy,
      draft: draftTrace(version),
      changedSinceValidation: published?.skippedUpdates.map(({ cause }) => cause) ?? [],
      validation: traceOf(published?.validatedAt, published?.validator),
      status: procesVerbal.status,
      sessionMeetingDate: DateOnly.fromUtcDate(procesVerbal.sessionMeetingDate).toJson(),
      sessionMeetingStartingTime: dateToTimeOnly(procesVerbal.sessionMeetingStartingTime),
      sessionMeetingEndingTime: dateToTimeOnly(procesVerbal.sessionMeetingEndingTime),
    };
  }
}

export class DetailedProcesVerbalMetadataDto extends createZodDto(
  z.object({
    id: z.string(),
    hasRenunciation: z.boolean(),
    absentMembres: z.array(z.string()),
    recordedMembres: z.array(z.string()),
    ordreDuJourId: z.uuid(),
    session: z.object({ id: z.string() }),
    sessionMeetingDate: dateOnlyJsonSchema,
    sessionMeetingStartingTime: timeOnlySchema,
    sessionMeetingEndingTime: timeOnlySchema,
    isManuallyEdited: z.boolean(),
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
    /** what changed elsewhere since the validated version, which kept the meeting as it was held */
    changedSinceValidation: z.array(z.enum(DOC_SYSTEM_UPDATE_CAUSES)),
    validation: traceSchema,
    presidentDeSeanceId: z.string().nullable(),
    secretaireDeSeanceId: z.string().nullable(),
    justiceDepartmentContactId: z.string().nullable(),
  }),
) {}
