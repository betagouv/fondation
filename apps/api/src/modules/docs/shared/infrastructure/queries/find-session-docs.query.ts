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
import { printedPresidentDeSeanceName } from '../../../official-report/infrastructure/recorded-signatories';
import {
  presentationPlanStatusOf,
  presentationPlanStatusSchema,
} from '../../../presentation-plan/infrastructure/presentation-plan-status';
import { docFileName } from '../../domain/doc-file-name';
import { DOC_SYSTEM_UPDATE_CAUSES } from '../../domain/doc-system-update-cause';
import { presentationTraceOf, presentationTraceSchema } from '../document-trace';
import { draftChangesBy, draftChangesBySchema, draftLastChange } from '../draft-changes-by';
import { OrdreDuJourFinder, officialReportReadinessSchema } from '../finders/ordre-du-jour.finder';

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
      where: { sessionId: query.sessionId },
      select: {
        author: { select: { firstName: true, id: true, lastName: true } },
        createdAt: true,
        id: true,
        justicePresentationPlans: {
          select: {
            plan: {
              select: {
                _count: { select: { ordresDuJour: true } },
                date: true,
                endTime: true,
                id: true,
                isPresented: true,
                pdfId: true,
                presenter: { select: { firstName: true, id: true, lastName: true } },
                presidentDeSeanceFirstName: true,
                presidentDeSeanceLastName: true,
                time: true,
              },
            },
          },
        },
        officialReportId: true,
        // an ordre du jour holds at most its validated version and the draft opened on top of it
        versions: {
          take: 2,
          orderBy: { version: 'desc' },
          select: {
            author: { select: { firstName: true, id: true, lastName: true } },
            createdAt: true,
            createdBy: true,
            editor: { select: { firstName: true, id: true, lastName: true } },
            outdated: true,
            presidentDeSeanceFirstName: true,
            presidentDeSeanceLastName: true,
            sessionMeetingDate: true,
            status: true,
            systemUpdatedAt: true,
            systemUpdates: { orderBy: { at: 'asc' }, select: { cause: true } },
            updatedAt: true,
            updatedBy: true,
            validatedAt: true,
            validator: { select: { firstName: true, id: true, lastName: true } },
          },
        },
      } satisfies Prisma.OrdreDuJourSelect,
    });

    const ordreDuJourFiles = ordresDuJour.flatMap(({ author, versions, ...ordreDuJour }) => {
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
          presentation: published ? presentationOf(ordreDuJour.justicePresentationPlans) : null,
          status: published ? ('VALIDATED' as const) : ('DRAFT' as const),
          validator: published?.validator ?? null,
        },
      ];
    });
    const officialReportReadiness = await this.ordresDuJour.findOfficialReportReadiness(query);

    const officialReports = await this.db.tx.officialReport.findMany({
      where: { ordreDuJour: { is: { sessionId: query.sessionId } } },
      select: {
        author: { select: { firstName: true, id: true, lastName: true } },
        createdAt: true,
        id: true,
        // a report holds at most its validated version and the draft opened on top of it
        versions: {
          take: 2,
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
            sessionMeetingDate: true,
            status: true,
            systemUpdatedAt: true,
            systemUpdates: { orderBy: { at: 'asc' }, select: { cause: true } },
            updatedAt: true,
            updatedBy: true,
            validatedAt: true,
            validator: { select: { firstName: true, id: true, lastName: true } },
          },
        },
      } satisfies Prisma.OfficialReportSelect,
    });

    const officialReportFiles = officialReports.flatMap(({ author, versions, ...report }) => {
      const published = versions.find(({ status }) => status === 'VALIDATED');
      const draft = versions.find(({ status }) => status === 'DRAFT');
      const shown = published ?? versions[0];
      if (!shown) return [];

      return [
        {
          ...report,
          ...shown,
          createdAt: report.createdAt,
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
      ...ordreDuJourFiles.map((file) => ({
        id: file.id,
        type: 'ordreDuJour' as const,
        date: file.sessionMeetingDate,
        meetingDate: DateOnly.fromUtcDate(file.sessionMeetingDate).toJson(),
        officialReportId: file.officialReportId,
        officialReportReadiness: officialReportReadiness.get(file.id) ?? null,
        presentationPlans: file.justicePresentationPlans.map(({ plan }) => ({
          id: plan.id,
          date: DateOnly.fromUtcDate(plan.date).toJson(),
          time: dateToTimeOnly(plan.time),
          presidentDeSeance: {
            firstName: plan.presidentDeSeanceFirstName,
            lastName: plan.presidentDeSeanceLastName,
          },
          status: presentationPlanStatusOf(plan),
          isPresented: plan.isPresented,
          otherOrdresDuJourCount: plan._count.ordresDuJour - 1,
        })),
        presentation: file.presentation,
        outdated: file.outdated,
        status: file.status,
        draftChangesBy: file.draftChangesBy,
        draftUpdate: file.draftChange
          ? {
              at: file.draftChange.at.toISOString(),
              by: writerOf(file.draftChange.by),
              causes: file.draftChange.causes,
              origin: file.draftChange.origin,
            }
          : null,
        createdAt: file.createdAt.toISOString(),
        createdBy: writerOf(file.creator),
        validatedAt: file.validatedAt?.toISOString() ?? null,
        validatedBy: writerOf(file.validator),
        name: docFileName({
          date: DateOnly.fromUtcDate(file.sessionMeetingDate),
          formation: null,
          presidentDeSeance: {
            firstName: file.presidentDeSeanceFirstName,
            lastName: file.presidentDeSeanceLastName,
          },
          sessionName: null,
          type: 'ORDRE_DU_JOUR',
          typeDeSaisine,
        }),
      })),
      ...officialReportFiles.map((file) => ({
        id: file.id,
        outdated: file.outdated,
        date: file.sessionMeetingDate,
        meetingDate: DateOnly.fromUtcDate(file.sessionMeetingDate).toJson(),
        type: 'officialReport' as const,
        status: file.status,
        draftChangesBy: file.draftChangesBy,
        draftUpdate: file.draftChange
          ? {
              at: file.draftChange.at.toISOString(),
              by: writerOf(file.draftChange.by),
              causes: file.draftChange.causes,
              origin: file.draftChange.origin,
            }
          : null,
        createdAt: file.createdAt.toISOString(),
        createdBy: writerOf(file.creator),
        validatedAt: file.validatedAt?.toISOString() ?? null,
        validatedBy: writerOf(file.validator),
        name: docFileName({
          date: DateOnly.fromUtcDate(file.sessionMeetingDate),
          formation: null,
          presidentDeSeance: printedPresidentDeSeanceName(file),
          sessionName: null,
          type: 'OFFICIAL_REPORT',
          typeDeSaisine,
        }),
      })),
    ];

    // an ordre du jour and the official report made from it stay side by side, newest group first
    const groups = Map.groupBy(documents, (document) =>
      document.type === 'ordreDuJour' ? (document.officialReportId ?? document.id) : document.id,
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

/** the validated notice, as for the official report, the only one that holds the ordre du jour for good */
function presentationOf(
  plans: readonly {
    plan: {
      date: Date;
      endTime: Date | null;
      id: string;
      isPresented: boolean;
      pdfId: string | null;
      presenter: { firstName: string; id: string; lastName: string } | null;
    };
  }[],
) {
  const validated = plans.find(({ plan }) => plan.pdfId !== null)?.plan;
  if (!validated?.isPresented) return { status: 'TO_PRESENT' as const };

  return { ...presentationTraceOf(validated), planId: validated.id, status: 'PRESENTED' as const };
}

export class FoundSessionDocsDto extends createZodDto(
  z.object({
    items: z.array(
      z.discriminatedUnion('type', [
        z.object({
          type: z.enum(['ordreDuJour']),
          id: z.string(),
          name: z.string(),
          meetingDate: dateOnlyJsonSchema,
          officialReportId: z.string().nullable(),
          /** null once the ordre du jour has its report */
          officialReportReadiness: officialReportReadinessSchema.nullable(),
          presentationPlans: z.array(
            z.object({
              id: z.string(),
              date: dateOnlyJsonSchema,
              time: timeOnlySchema,
              presidentDeSeance: z.object({ firstName: z.string(), lastName: z.string() }),
              status: presentationPlanStatusSchema,
              isPresented: z.boolean(),
              otherOrdresDuJourCount: z.number(),
            }),
          ),
          /** null while the ordre du jour has never been validated */
          presentation: z
            .discriminatedUnion('status', [
              z.object({ status: z.enum(['TO_PRESENT']) }),
              presentationTraceSchema.extend({ planId: z.string(), status: z.enum(['PRESENTED']) }),
            ])
            .nullable(),
          outdated: z.boolean(),
          /** DRAFT while the ordre du jour has never been validated */
          status: z.enum(['DRAFT', 'VALIDATED']),
          draftChangesBy: draftChangesBySchema,
          draftUpdate: draftUpdateSchema,
          /** tells apart the ordres du jour sharing a name, since the file name holds no time */
          createdAt: z.iso.datetime(),
          createdBy: writerSchema,
          validatedAt: z.iso.datetime().nullable(),
          validatedBy: writerSchema,
        }),
        z.object({
          type: z.enum(['officialReport']),
          id: z.string(),
          name: z.string(),
          meetingDate: dateOnlyJsonSchema,
          outdated: z.boolean(),
          /** DRAFT while the report has never been validated */
          status: z.enum(['DRAFT', 'VALIDATED']),
          draftChangesBy: draftChangesBySchema,
          draftUpdate: draftUpdateSchema,
          createdAt: z.iso.datetime(),
          createdBy: writerSchema,
          validatedAt: z.iso.datetime().nullable(),
          validatedBy: writerSchema,
        }),
      ]),
    ),
  }),
) {}
