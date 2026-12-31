import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { dateOnlyJsonSchema } from '../../../../../utils/date-only';
import { DateOnly } from '../../../../../utils/date-only';
import { assertIsDefined } from '../../../../../utils/is-defined';
import { dateToTimeOnly, timeOnlySchema } from '../../../../../utils/time-only';
import { writerOf, writerSchema } from '../../../../../utils/user.util';
import { Db } from '../../../../framework/database';
import { FormationEnum } from '../../../../shared/formation.enum';
import { canValidateDocument } from '../../../shared/domain/document.policies';
import {
  draftTrace,
  draftTraceSchema,
  restitutionTraceOf,
  restitutionTraceSchema,
  traceOf,
  traceSchema,
} from '../../../shared/infrastructure/document-trace';
import {
  ORDRE_DU_JOUR_CONTENT_VERSIONS,
  ordreDuJourContentOf,
} from '../../../shared/infrastructure/ordre-du-jour-content';
import { canEditNoticeDeRestitution } from '../../domain/notice-de-restitution.policies';
import {
  noticeDeRestitutionStatusOf,
  noticeDeRestitutionStatusSchema,
} from '../notice-de-restitution-status';

const presidentDeSeanceSchema = z.object({ firstName: z.string(), lastName: z.string() });

@Injectable()
export class DetailsNoticeDeRestitutionMetadataQuery {
  constructor(private readonly db: Db) {}

  async handle(query: { id: string }): Promise<DetailedNoticeDeRestitutionMetadataDto> {
    const noticeDeRestitution = await this.db.tx.noticeDeRestitution.findUnique({
      select: {
        author: { select: { firstName: true, id: true, lastName: true } },
        createdAt: true,
        date: true,
        editor: { select: { firstName: true, id: true, lastName: true } },
        endTime: true,
        hasRenunciation: true,
        hasRestitution: true,
        id: true,
        isManuallyEdited: true,
        membres: { select: { isAbsent: true, membreId: true } },
        ordresDuJour: {
          select: {
            comment: true,
            ordreDuJour: { select: { formation: true } },
            ordreDuJourId: true,
          },
        },
        outdated: true,
        pdfId: true,
        presidentDeSeanceId: true,
        removedOrdresDuJour: {
          orderBy: { removedAt: 'asc' },
          select: {
            ordreDuJour: {
              select: {
                versions: {
                  ...ORDRE_DU_JOUR_CONTENT_VERSIONS,
                  select: {
                    presidentDeSeanceFirstName: true,
                    presidentDeSeanceLastName: true,
                    seanceDate: true,
                    status: true,
                  },
                },
              },
            },
            ordreDuJourId: true,
            removedAt: true,
            remover: { select: { firstName: true, id: true, lastName: true } },
            takenBy: {
              select: {
                date: true,
                id: true,
                presidentDeSeanceFirstName: true,
                presidentDeSeanceLastName: true,
                time: true,
              },
            },
          },
        },
        representantDsjId: true,
        restitutionAuthor: { select: { firstName: true, id: true, lastName: true } },
        secretaireDeSeanceId: true,
        time: true,
        updatedAt: true,
        validatedAt: true,
        validator: { select: { firstName: true, id: true, lastName: true } },
      } satisfies Prisma.NoticeDeRestitutionSelect,
      where: { id: query.id },
    });

    if (!noticeDeRestitution) throw new NotFoundException();
    const status = noticeDeRestitutionStatusOf(noticeDeRestitution);

    return {
      absentMembreIds: noticeDeRestitution.membres.filter((m) => m.isAbsent).map((m) => m.membreId),
      canEdit: canEditNoticeDeRestitution(noticeDeRestitution),
      canValidate: canValidateDocument({ isValidated: status === 'VALIDATED' }),
      date: DateOnly.fromUtcDate(noticeDeRestitution.date).toJson(),
      // a notice has no version underneath: its draft is the notice itself, never opened by the application
      draft: draftTrace({ ...noticeDeRestitution, status, systemUpdatedAt: null, systemUpdates: [] }),
      formation: assertIsDefined(noticeDeRestitution.ordresDuJour[0]).ordreDuJour.formation,
      hasRenunciation: noticeDeRestitution.hasRenunciation,
      hasRestitution: noticeDeRestitution.hasRestitution,
      id: noticeDeRestitution.id,
      isManuallyEdited: noticeDeRestitution.isManuallyEdited,
      ordresDuJour: noticeDeRestitution.ordresDuJour.map(({ ordreDuJourId, comment }) => ({
        comment,
        id: ordreDuJourId,
      })),
      outdated: noticeDeRestitution.outdated,
      presidentDeSeanceId: noticeDeRestitution.presidentDeSeanceId,
      recordedMembreIds: noticeDeRestitution.membres.map(({ membreId }) => membreId),
      removedOrdresDuJour: noticeDeRestitution.removedOrdresDuJour.flatMap(
        ({ ordreDuJour, ordreDuJourId, remover, removedAt, takenBy }) => {
          const content = ordreDuJourContentOf(ordreDuJour.versions);
          if (!content) return [];

          return [
            {
              ordreDuJour: {
                id: ordreDuJourId,
                presidentDeSeance: {
                  firstName: content.presidentDeSeanceFirstName,
                  lastName: content.presidentDeSeanceLastName,
                },
                seanceDate: DateOnly.fromUtcDate(content.seanceDate).toJson(),
              },
              removedAt: removedAt.toISOString(),
              removedBy: writerOf(remover),
              takenBy: {
                date: DateOnly.fromUtcDate(takenBy.date).toJson(),
                id: takenBy.id,
                presidentDeSeance: {
                  firstName: takenBy.presidentDeSeanceFirstName,
                  lastName: takenBy.presidentDeSeanceLastName,
                },
                time: dateToTimeOnly(takenBy.time),
              },
            },
          ];
        },
      ),
      representantDsjId: noticeDeRestitution.representantDsjId?.toString() ?? null,
      restitution: noticeDeRestitution.hasRestitution ? restitutionTraceOf(noticeDeRestitution) : null,
      secretaireDeSeanceId: noticeDeRestitution.secretaireDeSeanceId,
      status,
      time: dateToTimeOnly(noticeDeRestitution.time),
      validation:
        status === 'VALIDATED'
          ? traceOf(noticeDeRestitution.validatedAt, noticeDeRestitution.validator)
          : null,
    };
  }
}

export class DetailedNoticeDeRestitutionMetadataDto extends createZodDto(
  z.object({
    absentMembreIds: z.array(z.string()),
    canEdit: z.boolean(),
    canValidate: z.boolean(),
    date: dateOnlyJsonSchema,
    draft: draftTraceSchema,
    formation: z.enum(FormationEnum),
    hasRenunciation: z.boolean(),
    hasRestitution: z.boolean(),
    id: z.string(),
    isManuallyEdited: z.boolean(),
    ordresDuJour: z.array(z.object({ comment: z.string(), id: z.string() })),
    outdated: z.boolean(),
    presidentDeSeanceId: z.string().nullable(),
    recordedMembreIds: z.array(z.string()),
    removedOrdresDuJour: z.array(
      z.object({
        ordreDuJour: z.object({
          id: z.string(),
          presidentDeSeance: presidentDeSeanceSchema,
          seanceDate: dateOnlyJsonSchema,
        }),
        removedAt: z.iso.datetime(),
        removedBy: writerSchema,
        takenBy: z.object({
          date: dateOnlyJsonSchema,
          id: z.string(),
          presidentDeSeance: presidentDeSeanceSchema,
          time: timeOnlySchema,
        }),
      }),
    ),
    representantDsjId: z.string().nullable(),
    restitution: restitutionTraceSchema.nullable(),
    secretaireDeSeanceId: z.string().nullable(),
    status: noticeDeRestitutionStatusSchema,
    time: timeOnlySchema,
    validation: traceSchema,
  }),
) {}
