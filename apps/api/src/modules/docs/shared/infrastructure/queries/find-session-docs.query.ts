import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema } from '../../../../../utils/date-only';
import { dateToTimeOnly, timeOnlySchema } from '../../../../../utils/time-only';
import { writerOf, writerSchema } from '../../../../../utils/user.util';
import { Db } from '../../../../framework/database';
import { TransparenceService } from '../../../../session/transparence/infrastructure/transparence.service';
import {
  noticeDeRestitutionStatusOf,
  noticeDeRestitutionStatusSchema,
} from '../../../notice-de-restitution/infrastructure/notice-de-restitution-status';
import { printedPresidentDeSeanceName } from '../../../proces-verbal/infrastructure/recorded-signataires';
import { docFileName } from '../../domain/doc-file-name';
import { DOC_SYSTEM_UPDATE_CAUSES } from '../../domain/doc-system-update-cause';
import { restitutionTraceOf, restitutionTraceSchema } from '../document-trace';
import { draftChangesBy, draftChangesBySchema, draftLastChange } from '../draft-changes-by';
import { OrdreDuJourFinder, procesVerbalReadinessSchema } from '../finders/ordre-du-jour.finder';

const draftUpdateSchema = z
  .object({
    at: z.iso.datetime(),
    /** null when the application made the change, or its author is gone */
    by: writerSchema,
    causes: z.array(z.enum(DOC_SYSTEM_UPDATE_CAUSES)),
    origin: z.enum(['PERSON', 'SYSTEM']),
  })
  .nullable();

@Injectable()
export class FindSessionDocsQuery {
  constructor(
    private readonly db: Db,
    private readonly ordresDuJour: OrdreDuJourFinder,
    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  @Transactional()
  async handle(query: { sessionId: string }): Promise<FoundSessionDocsDto> {
    const sessions = await this.sessions.internalFindSessions({ sessionIds: [query.sessionId] });
    const session = sessions.get(query.sessionId);
    const ordresDuJour = await this.db.tx.ordreDuJour.findMany({
      select: {
        author: { select: { firstName: true, id: true, lastName: true } },
        createdAt: true,
        id: true,
        noticesDeRestitution: {
          select: {
            noticeDeRestitution: {
              select: {
                _count: { select: { ordresDuJour: true } },
                date: true,
                endTime: true,
                hasRestitution: true,
                id: true,
                pdfId: true,
                presidentDeSeanceFirstName: true,
                presidentDeSeanceLastName: true,
                restitutionAuthor: { select: { firstName: true, id: true, lastName: true } },
                time: true,
              },
            },
          },
        },
        procesVerbalId: true,
        // an ordre du jour holds at most its validated version and the draft opened on top of it
        versions: {
          orderBy: { version: 'desc' },
          select: {
            author: { select: { firstName: true, id: true, lastName: true } },
            createdAt: true,
            createdBy: true,
            editor: { select: { firstName: true, id: true, lastName: true } },
            outdated: true,
            presidentDeSeanceFirstName: true,
            presidentDeSeanceLastName: true,
            seanceDate: true,
            status: true,
            systemUpdatedAt: true,
            systemUpdates: { orderBy: { at: 'asc' }, select: { cause: true } },
            updatedAt: true,
            updatedBy: true,
            validatedAt: true,
            validator: { select: { firstName: true, id: true, lastName: true } },
          },
          take: 2,
        },
      } satisfies Prisma.OrdreDuJourSelect,
      where: { sessionId: query.sessionId },
    });

    const ordreDuJourDocs = ordresDuJour.flatMap(({ author, versions, ...ordreDuJour }) => {
      const published = versions.find(({ status }) => status === 'VALIDATED');
      const draft = versions.find(({ status }) => status === 'DRAFT');
      const shown = published ?? versions[0];
      if (!shown) return [];

      return [
        {
          ...ordreDuJour,
          ...shown,
          // the version carries its own createdAt, which must not pass for the ordre du jour's
          createdAt: ordreDuJour.createdAt,
          creator: author,
          draftChange: draft ? draftLastChange(draft, { overValidated: Boolean(published) }) : null,
          draftChangesBy: draft ? draftChangesBy(draft) : null,
          // the upstream changes land in the draft, and the reader has to be told even though the
          // validated version they are shown knows nothing of them
          outdated: versions.some((version) => version.outdated),
          restitution: published ? restitutionOf(ordreDuJour.noticesDeRestitution) : null,
          status: published ? ('VALIDATED' as const) : ('DRAFT' as const),
          validator: published?.validator ?? null,
        },
      ];
    });
    const procesVerbalReadiness = await this.ordresDuJour.findProcesVerbalReadiness(query);

    const procesVerbaux = await this.db.tx.procesVerbal.findMany({
      select: {
        author: { select: { firstName: true, id: true, lastName: true } },
        createdAt: true,
        id: true,
        // a procès-verbal holds at most its validated version and the draft opened on top of it
        versions: {
          orderBy: { version: 'desc' },
          select: {
            author: { select: { firstName: true, id: true, lastName: true } },
            createdAt: true,
            createdBy: true,
            editor: { select: { firstName: true, id: true, lastName: true } },
            outdated: true,
            presidentDeSeance: { select: { firstName: true, lastName: true } },
            presidentDeSeanceFirstName: true,
            presidentDeSeanceLastName: true,
            seanceDate: true,
            status: true,
            systemUpdatedAt: true,
            systemUpdates: { orderBy: { at: 'asc' }, select: { cause: true } },
            updatedAt: true,
            updatedBy: true,
            validatedAt: true,
            validator: { select: { firstName: true, id: true, lastName: true } },
          },
          take: 2,
        },
      } satisfies Prisma.ProcesVerbalSelect,
      where: { ordreDuJour: { is: { sessionId: query.sessionId } } },
    });

    const procesVerbalDocs = procesVerbaux.flatMap(({ author, versions, ...procesVerbal }) => {
      const published = versions.find(({ status }) => status === 'VALIDATED');
      const draft = versions.find(({ status }) => status === 'DRAFT');
      const shown = published ?? versions[0];
      if (!shown) return [];

      return [
        {
          ...procesVerbal,
          ...shown,
          createdAt: procesVerbal.createdAt,
          creator: author,
          draftChange: draft ? draftLastChange(draft, { overValidated: Boolean(published) }) : null,
          draftChangesBy: draft ? draftChangesBy(draft) : null,
          outdated: versions.some((version) => version.outdated),
          status: published ? ('VALIDATED' as const) : ('DRAFT' as const),
          validator: published?.validator ?? null,
        },
      ];
    });

    if (!session) return { items: [] };

    const { typeDeSaisine } = session;
    const documents = [
      ...ordreDuJourDocs.map((doc) => ({
        createdAt: doc.createdAt.toISOString(),
        createdBy: writerOf(doc.creator),
        date: doc.seanceDate,
        draftChangesBy: doc.draftChangesBy,
        draftUpdate: doc.draftChange
          ? {
              at: doc.draftChange.at.toISOString(),
              by: writerOf(doc.draftChange.by),
              causes: doc.draftChange.causes,
              origin: doc.draftChange.origin,
            }
          : null,
        id: doc.id,
        name: docFileName({
          date: DateOnly.fromUtcDate(doc.seanceDate),
          formation: null,
          presidentDeSeance: {
            firstName: doc.presidentDeSeanceFirstName,
            lastName: doc.presidentDeSeanceLastName,
          },
          sessionName: null,
          type: 'ORDRE_DU_JOUR',
          typeDeSaisine,
        }),
        noticesDeRestitution: doc.noticesDeRestitution.map(({ noticeDeRestitution }) => ({
          date: DateOnly.fromUtcDate(noticeDeRestitution.date).toJson(),
          hasRestitution: noticeDeRestitution.hasRestitution,
          id: noticeDeRestitution.id,
          otherOrdresDuJourCount: noticeDeRestitution._count.ordresDuJour - 1,
          presidentDeSeance: {
            firstName: noticeDeRestitution.presidentDeSeanceFirstName,
            lastName: noticeDeRestitution.presidentDeSeanceLastName,
          },
          status: noticeDeRestitutionStatusOf(noticeDeRestitution),
          time: dateToTimeOnly(noticeDeRestitution.time),
        })),
        outdated: doc.outdated,
        procesVerbalId: doc.procesVerbalId,
        procesVerbalReadiness: procesVerbalReadiness.get(doc.id) ?? null,
        restitution: doc.restitution,
        seanceDate: DateOnly.fromUtcDate(doc.seanceDate).toJson(),
        status: doc.status,
        type: 'ordreDuJour' as const,
        validatedAt: doc.validatedAt?.toISOString() ?? null,
        validatedBy: writerOf(doc.validator),
      })),
      ...procesVerbalDocs.map((doc) => ({
        createdAt: doc.createdAt.toISOString(),
        createdBy: writerOf(doc.creator),
        date: doc.seanceDate,
        draftChangesBy: doc.draftChangesBy,
        draftUpdate: doc.draftChange
          ? {
              at: doc.draftChange.at.toISOString(),
              by: writerOf(doc.draftChange.by),
              causes: doc.draftChange.causes,
              origin: doc.draftChange.origin,
            }
          : null,
        id: doc.id,
        name: docFileName({
          date: DateOnly.fromUtcDate(doc.seanceDate),
          formation: null,
          presidentDeSeance: printedPresidentDeSeanceName(doc),
          sessionName: null,
          type: 'PROCES_VERBAL',
          typeDeSaisine,
        }),
        outdated: doc.outdated,
        seanceDate: DateOnly.fromUtcDate(doc.seanceDate).toJson(),
        status: doc.status,
        type: 'procesVerbal' as const,
        validatedAt: doc.validatedAt?.toISOString() ?? null,
        validatedBy: writerOf(doc.validator),
      })),
    ];

    // an ordre du jour and the procès-verbal made from it stay side by side, newest group first
    const groups = Map.groupBy(documents, (document) =>
      document.type === 'ordreDuJour' ? (document.procesVerbalId ?? document.id) : document.id,
    );

    const ordered = [...groups.values()]
      .map((group) => [...group].sort((a, b) => (a.type === b.type ? 0 : a.type === 'ordreDuJour' ? -1 : 1)))
      .sort(([a], [b]) => {
        if (!a || !b) return 0;

        return b.date.getTime() - a.date.getTime() || Date.parse(b.createdAt) - Date.parse(a.createdAt);
      })
      .flat();

    return { items: ordered.map(({ date: _date, ...item }) => item) };
  }
}

/** the validated notice, as for the procès-verbal, the only one that holds the ordre du jour for good */
function restitutionOf(
  noticesDeRestitution: readonly {
    noticeDeRestitution: {
      date: Date;
      endTime: Date | null;
      hasRestitution: boolean;
      id: string;
      pdfId: string | null;
      restitutionAuthor: { firstName: string; id: string; lastName: string } | null;
    };
  }[],
) {
  const validated = noticesDeRestitution.find(
    ({ noticeDeRestitution }) => noticeDeRestitution.pdfId !== null,
  )?.noticeDeRestitution;
  if (!validated?.hasRestitution) return { status: 'A_RESTITUER' as const };

  return {
    ...restitutionTraceOf(validated),
    noticeDeRestitutionId: validated.id,
    status: 'RESTITUE' as const,
  };
}

export class FoundSessionDocsDto extends createZodDto(
  z.object({
    items: z.array(
      z.discriminatedUnion('type', [
        z.object({
          /** tells apart the ordres du jour sharing a name, since the file name holds no time */
          createdAt: z.iso.datetime(),
          createdBy: writerSchema,
          draftChangesBy: draftChangesBySchema,
          draftUpdate: draftUpdateSchema,
          id: z.string(),
          name: z.string(),
          noticesDeRestitution: z.array(
            z.object({
              date: dateOnlyJsonSchema,
              hasRestitution: z.boolean(),
              id: z.string(),
              otherOrdresDuJourCount: z.number(),
              presidentDeSeance: z.object({ firstName: z.string(), lastName: z.string() }),
              status: noticeDeRestitutionStatusSchema,
              time: timeOnlySchema,
            }),
          ),
          outdated: z.boolean(),
          procesVerbalId: z.string().nullable(),
          /** null once the ordre du jour has its procès-verbal */
          procesVerbalReadiness: procesVerbalReadinessSchema.nullable(),
          /** null while the ordre du jour has never been validated */
          restitution: z
            .discriminatedUnion('status', [
              z.object({ status: z.enum(['A_RESTITUER']) }),
              restitutionTraceSchema.extend({
                noticeDeRestitutionId: z.string(),
                status: z.enum(['RESTITUE']),
              }),
            ])
            .nullable(),
          seanceDate: dateOnlyJsonSchema,
          /** DRAFT while the ordre du jour has never been validated */
          status: z.enum(['DRAFT', 'VALIDATED']),
          type: z.enum(['ordreDuJour']),
          validatedAt: z.iso.datetime().nullable(),
          validatedBy: writerSchema,
        }),
        z.object({
          createdAt: z.iso.datetime(),
          createdBy: writerSchema,
          draftChangesBy: draftChangesBySchema,
          draftUpdate: draftUpdateSchema,
          id: z.string(),
          name: z.string(),
          outdated: z.boolean(),
          seanceDate: dateOnlyJsonSchema,
          /** DRAFT while the procès-verbal has never been validated */
          status: z.enum(['DRAFT', 'VALIDATED']),
          type: z.enum(['procesVerbal']),
          validatedAt: z.iso.datetime().nullable(),
          validatedBy: writerSchema,
        }),
      ]),
    ),
  }),
) {}
