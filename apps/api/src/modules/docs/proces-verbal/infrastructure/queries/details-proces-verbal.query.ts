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
            propositions: { where: { OR: [{ htmlOutdated: true }, { noteOutdatedBy: { not: null } }] } },
          },
        },
        createdBy: true,
        hasRenunciation: true,
        isManuallyEdited: true,
        membres: { select: { isAbsent: true, membreId: true } },
        outdated: true,
        presidentDeSeanceId: true,
        procesVerbal: { select: { id: true, ordreDuJour: { select: { id: true, sessionId: true } } } },
        representantDsjId: true,
        seanceDate: true,
        seanceEndingTime: true,
        seanceStartingTime: true,
        secretaireDeSeanceId: true,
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
      absentMembres: procesVerbal.membres.flatMap((membre) =>
        membre.isAbsent && membre.membreId ? [membre.membreId] : [],
      ),
      canDiscardDraft: canDiscardDraft({ ...changes, hasValidatedVersion }),
      canValidate: canValidateDocument({ isValidated: version.status === 'VALIDATED' }),
      changedSinceValidation: published?.skippedUpdates.map(({ cause }) => cause) ?? [],
      draft: draftTrace(version),
      draftChangesBy: changes.changesBy,
      hasRenunciation: procesVerbal.hasRenunciation,
      hasValidatedVersion,
      id: procesVerbal.id,
      isManuallyEdited: procesVerbal.isManuallyEdited,
      ordreDuJourId: ordreDuJour.id,
      outdated: version.outdated,
      outdatedPropositions: version._count.propositions,
      presidentDeSeanceId: procesVerbal.presidentDeSeanceId,
      recordedMembres: procesVerbal.membres.flatMap(({ membreId }) => (membreId ? [membreId] : [])),
      representantDsjId: procesVerbal.representantDsjId?.toString() ?? null,
      seanceDate: DateOnly.fromUtcDate(procesVerbal.seanceDate).toJson(),
      seanceEndingTime: dateToTimeOnly(procesVerbal.seanceEndingTime),
      seanceStartingTime: dateToTimeOnly(procesVerbal.seanceStartingTime),
      secretaireDeSeanceId: procesVerbal.secretaireDeSeanceId,
      session: { id: ordreDuJour.sessionId },
      status: procesVerbal.status,
      validation: traceOf(published?.validatedAt, published?.validator),
    };
  }
}

export class DetailedProcesVerbalMetadataDto extends createZodDto(
  z.object({
    absentMembres: z.array(z.string()),
    canDiscardDraft: z.boolean(),
    canValidate: z.boolean(),
    /** what changed elsewhere since the validated version, which kept the séance as it was held */
    changedSinceValidation: z.array(z.enum(DOC_SYSTEM_UPDATE_CAUSES)),
    draft: draftTraceSchema,
    draftChangesBy: draftChangesBySchema,
    hasRenunciation: z.boolean(),
    hasValidatedVersion: z.boolean(),
    id: z.string(),
    isManuallyEdited: z.boolean(),
    ordreDuJourId: z.uuid(),
    /** another text is proposed for at least one of its blocks, and waits for the reader's call */
    outdated: z.boolean(),
    /** zero while the introduction or the conclusion is the one waiting */
    outdatedPropositions: z.number().int(),
    presidentDeSeanceId: z.string().nullable(),
    recordedMembres: z.array(z.string()),
    representantDsjId: z.string().nullable(),
    seanceDate: dateOnlyJsonSchema,
    seanceEndingTime: timeOnlySchema,
    seanceStartingTime: timeOnlySchema,
    secretaireDeSeanceId: z.string().nullable(),
    session: z.object({ id: z.string() }),
    status: z.enum(['DRAFT', 'VALIDATED']),
    validation: traceSchema,
  }),
) {}
