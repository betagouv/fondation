import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { lastChangeSchema, writerOf } from '../../../../utils/user.util';
import { Db } from '../../../framework/database';
import { Files } from '../../../framework/files';
import { GenderEnum } from '../../../shared/gender.enum';
import {
  documentStatusOf,
  callForApplicationsDocumentStatusOf,
  canDeleteDocument,
  canEditDocument,
  documentEditNeedsConfirmation,
  canValidateDocument,
  DOCUMENT_ACTIONS,
  documentTraceOf,
  CALL_FOR_APPLICATIONS_SIGNATORIES,
  DOCUMENT_METADATA,
  printedMetadataOf,
  signatoryOf,
} from '../../domain/call-for-applications-document';
import {
  printedRecipientsOf,
  proposedRecipientsOf,
  RECIPIENT_OFFICES,
  recipientOfficeOf,
} from '../../domain/call-for-applications-recipients';
import { callForApplicationsDocumentStatusSchema } from '../call-for-applications.dto';
import { CALL_FOR_APPLICATIONS_DOCUMENT_HEADINGS } from '../document/call-for-applications-document.html';
import { SIGNED_DOCUMENT_SELECT } from '../signed-document.select';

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
        attachments: SIGNED_DOCUMENT_SELECT,
        document: {
          select: {
            date: true,
            html: true,
            outdated: true,
            pdfId: true,
            recipients: { select: { gender: true, office: true } },
            signatory: true,
          },
        },
        signedVersionOutdated: true,
        status: true,
        type: true,
      } satisfies Prisma.CallForApplicationsSelect,
      where: { id: query.callId },
    });
    if (!call?.document) throw new NotFoundException();

    const user = await this.db.tx.user.findUnique({
      select: { fonctionAuCsm: true } satisfies Prisma.UserSelect,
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

    const proposed = await this.db.tx.callForApplicationsRecipient.findMany({
      select: { gender: true, office: true } satisfies Prisma.CallForApplicationsRecipientSelect,
    });
    const recipients = printedRecipientsOf(call.document.recipients, proposedRecipientsOf(proposed));
    const { pdfId } = call.document;
    const document = { status: documentStatusOf(call, call.document, call.attachments) };
    const pdfUrl = pdfId ? (await this.files.getPublicUrls([pdfId]))[pdfId] : undefined;
    return {
      canDelete: canDeleteDocument(call, document),
      canEdit: canEditDocument(call, document, query.actor),
      canValidate: canValidateDocument(document, {
        fonctionAuCsm: user?.fonctionAuCsm ?? null,
        isAdmin: query.actor.isAdmin,
      }),
      date: DateOnly.fromUtcDate(call.document.date).toJson(),
      editNeedsConfirmation: documentEditNeedsConfirmation(document),
      headings: [...CALL_FOR_APPLICATIONS_DOCUMENT_HEADINGS[call.type]],
      isEdited: call.document.html !== null,
      isOutdated: call.document.outdated,
      pdfUrl: pdfUrl?.toString() ?? null,
      printedFields: [...printedMetadataOf(call.type)],
      recipients: RECIPIENT_OFFICES.flatMap((id) =>
        recipients
          .filter(({ office }) => office === id)
          .map(({ gender }) => ({ civility: gender, id, ...recipientOfficeOf(id) })),
      ),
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
    /** once published its signed version is online: a change has it signed again */
    editNeedsConfirmation: z.boolean(),
    /** the headings the template styles that the editor offers */
    headings: z.array(z.object({ label: z.string(), level: z.union([z.literal(2), z.literal(3)]) })),
    isEdited: z.boolean(),
    isOutdated: z.boolean(),
    pdfUrl: z.url().nullable(),
    /** changing one of them replaces a text rewritten by hand */
    printedFields: z.array(z.enum(DOCUMENT_METADATA)),
    /** the offices it is sent to in the order of the header with the civility it prints */
    recipients: z.array(
      z.object({
        civility: z.enum(GenderEnum),
        /** in the order to offer them */
        civilities: z.array(z.object({ id: z.enum(GenderEnum), label: z.string(), line: z.string() })),
        id: z.enum(RECIPIENT_OFFICES),
        /** whatever its holder */
        name: z.string(),
      }),
    ),
    signatory: z.enum(CALL_FOR_APPLICATIONS_SIGNATORIES),
    status: callForApplicationsDocumentStatusSchema,
    trace: z.object({
      generated: lastChangeSchema.nullable(),
      updated: lastChangeSchema.nullable(),
      validated: lastChangeSchema.nullable(),
    }),
  }),
) {}
