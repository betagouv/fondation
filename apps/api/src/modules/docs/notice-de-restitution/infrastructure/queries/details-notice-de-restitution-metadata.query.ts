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
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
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
        justiceDepartmentContactId: true,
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
                    sessionMeetingDate: true,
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
      id: noticeDeRestitution.id,
      presidentDeSeanceId: noticeDeRestitution.presidentDeSeanceId,
      secretaireDeSeanceId: noticeDeRestitution.secretaireDeSeanceId,
      outdated: noticeDeRestitution.outdated,
      status,
      hasRestitution: noticeDeRestitution.hasRestitution,
      canEdit: canEditNoticeDeRestitution(noticeDeRestitution),
      canValidate: canValidateDocument({ isValidated: status === 'VALIDATED' }),
      // a notice has no version underneath: its draft is the notice itself, never opened by the application
      draft: draftTrace({ ...noticeDeRestitution, status, systemUpdatedAt: null, systemUpdates: [] }),
      validation:
        status === 'VALIDATED'
          ? traceOf(noticeDeRestitution.validatedAt, noticeDeRestitution.validator)
          : null,
      restitution: noticeDeRestitution.hasRestitution ? restitutionTraceOf(noticeDeRestitution) : null,
      isManuallyEdited: noticeDeRestitution.isManuallyEdited,
      hasRenunciation: noticeDeRestitution.hasRenunciation,
      date: DateOnly.fromUtcDate(noticeDeRestitution.date).toJson(),
      time: dateToTimeOnly(noticeDeRestitution.time),
      formation: prismaFormationEnumToFormationEnum(
        assertIsDefined(noticeDeRestitution.ordresDuJour[0]).ordreDuJour.formation,
      ),
      ordresDuJour: noticeDeRestitution.ordresDuJour.map(({ ordreDuJourId, comment }) => ({
        comment,
        id: ordreDuJourId,
      })),
      justiceDepartmentContactId: noticeDeRestitution.justiceDepartmentContactId?.toString() ?? null,
      absentMembreIds: noticeDeRestitution.membres.filter((m) => m.isAbsent).map((m) => m.membreId),
      recordedMembreIds: noticeDeRestitution.membres.map(({ membreId }) => membreId),
      removedOrdresDuJour: noticeDeRestitution.removedOrdresDuJour.flatMap(
        ({ ordreDuJour, ordreDuJourId, remover, removedAt, takenBy }) => {
          const content = ordreDuJourContentOf(ordreDuJour.versions);
          if (!content) return [];

          return [
            {
              ordreDuJour: {
                id: ordreDuJourId,
                sessionMeetingDate: DateOnly.fromUtcDate(content.sessionMeetingDate).toJson(),
                presidentDeSeance: {
                  firstName: content.presidentDeSeanceFirstName,
                  lastName: content.presidentDeSeanceLastName,
                },
              },
              takenBy: {
                id: takenBy.id,
                date: DateOnly.fromUtcDate(takenBy.date).toJson(),
                time: dateToTimeOnly(takenBy.time),
                presidentDeSeance: {
                  firstName: takenBy.presidentDeSeanceFirstName,
                  lastName: takenBy.presidentDeSeanceLastName,
                },
              },
              removedAt: removedAt.toISOString(),
              removedBy: writerOf(remover),
            },
          ];
        },
      ),
    };
  }
}

export class DetailedNoticeDeRestitutionMetadataDto extends createZodDto(
  z.object({
    id: z.string(),
    time: timeOnlySchema,
    date: dateOnlyJsonSchema,
    outdated: z.boolean(),
    status: noticeDeRestitutionStatusSchema,
    hasRestitution: z.boolean(),
    canEdit: z.boolean(),
    canValidate: z.boolean(),
    draft: draftTraceSchema,
    validation: traceSchema,
    /** null while the notice is not restituée */
    restitution: restitutionTraceSchema.nullable(),
    isManuallyEdited: z.boolean(),
    formation: z.enum(FormationEnum),
    ordresDuJour: z.array(z.object({ id: z.string(), comment: z.string() })),
    presidentDeSeanceId: z.string().nullable(),
    secretaireDeSeanceId: z.string().nullable(),
    justiceDepartmentContactId: z.string().nullable(),
    hasRenunciation: z.boolean(),
    absentMembreIds: z.array(z.string()),
    recordedMembreIds: z.array(z.string()),
    removedOrdresDuJour: z.array(
      z.object({
        ordreDuJour: z.object({
          id: z.string(),
          sessionMeetingDate: dateOnlyJsonSchema,
          presidentDeSeance: presidentDeSeanceSchema,
        }),
        takenBy: z.object({
          id: z.string(),
          date: dateOnlyJsonSchema,
          time: timeOnlySchema,
          presidentDeSeance: presidentDeSeanceSchema,
        }),
        removedAt: z.iso.datetime(),
        removedBy: writerSchema,
      }),
    ),
  }),
) {}
