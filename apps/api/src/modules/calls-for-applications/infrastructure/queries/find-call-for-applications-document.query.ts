import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { lastChangeSchema, writerOf } from '../../../../utils/user.util';
import { Db } from '../../../framework/database';
import { Files } from '../../../framework/files';
import {
  documentStatusOf,
  callForApplicationsDocumentStatusOf,
  canDeleteDocument,
  canEditDocument,
  canValidateDocument,
  DOCUMENT_ACTIONS,
  documentTraceOf,
  CALL_FOR_APPLICATIONS_SIGNATORIES,
  DOCUMENT_METADATA,
  printedMetadataOf,
  signatoryOf,
} from '../../domain/call-for-applications-document';
import { callForApplicationsDocumentStatusSchema } from '../call-for-applications.dto';
import { CALL_FOR_APPLICATIONS_DOCUMENT_HEADINGS } from '../document/call-for-applications-document.html';

@Injectable()
export class FindCallForApplicationsDocumentQuery {
  constructor(
    private readonly db: Db,
    private readonly files: Files,
  ) {}

  @Transactional()
  async handle(query: {
    actor: { id: string; isAdmin: boolean };
    callId: string;
  }): Promise<FoundCallForApplicationsDocumentDto> {
    const call = await this.db.tx.callForApplications.findUnique({
      select: {
        document: { select: { date: true, html: true, outdated: true, pdfId: true, signatory: true } },
        status: true,
        type: true,
      } satisfies Prisma.CallForApplicationsSelect,
      where: { id: query.callId },
    });
    if (!call?.document) throw new NotFoundException();

    const user = await this.db.tx.user.findUnique({
      select: { duty: true } satisfies Prisma.UserSelect,
      where: { id: query.actor.id },
    });
    const changes = await this.db.tx.callForApplicationsChange.findMany({
      orderBy: [{ at: 'desc' }, { id: 'asc' }],
      select: {
        action: true,
        at: true,
        author: { select: { firstName: true, id: true, lastName: true } },
      } satisfies Prisma.CallForApplicationsChangeSelect,
      where: { action: { in: [...DOCUMENT_ACTIONS] }, callId: query.callId },
    });
    const trace = documentTraceOf(changes);
    const traced = (change: (typeof changes)[number] | null) =>
      change && { at: change.at.toISOString(), by: writerOf(change.author) };

    const { pdfId } = call.document;
    const document = { status: documentStatusOf(pdfId) };
    const pdfUrl = pdfId ? (await this.files.getPublicUrls([pdfId]))[pdfId] : undefined;
    return {
      canDelete: canDeleteDocument(call, document),
      canEdit: canEditDocument(call, document),
      canValidate: canValidateDocument(call, document, {
        duty: user?.duty ?? null,
        isAdmin: query.actor.isAdmin,
      }),
      date: DateOnly.fromUtcDate(call.document.date).toJson(),
      headings: [...CALL_FOR_APPLICATIONS_DOCUMENT_HEADINGS[call.type]],
      isEdited: call.document.html !== null,
      isOutdated: call.document.outdated,
      pdfUrl: pdfUrl?.toString() ?? null,
      printedFields: [...printedMetadataOf(call.type)],
      signatory: signatoryOf(call.type, call.document.signatory),
      status: callForApplicationsDocumentStatusOf(document.status),
      trace: {
        generated: traced(trace.generated),
        updated: traced(trace.updated),
        // a change sends a validated document back to draft
        validated: pdfId ? traced(trace.validated) : null,
      },
    };
  }
}

export class FoundCallForApplicationsDocumentDto extends createZodDto(
  z.object({
    canDelete: z.boolean(),
    canEdit: z.boolean(),
    canValidate: z.boolean(),
    date: dateOnlyJsonSchema,
    /** the headings the template styles that the editor offers */
    headings: z.array(z.object({ label: z.string(), level: z.union([z.literal(2), z.literal(3)]) })),
    isEdited: z.boolean(),
    isOutdated: z.boolean(),
    pdfUrl: z.url().nullable(),
    /** changing one of them replaces a text rewritten by hand */
    printedFields: z.array(z.enum(DOCUMENT_METADATA)),
    signatory: z.enum(CALL_FOR_APPLICATIONS_SIGNATORIES),
    status: callForApplicationsDocumentStatusSchema,
    trace: z.object({
      generated: lastChangeSchema.nullable(),
      updated: lastChangeSchema.nullable(),
      validated: lastChangeSchema.nullable(),
    }),
  }),
) {}
