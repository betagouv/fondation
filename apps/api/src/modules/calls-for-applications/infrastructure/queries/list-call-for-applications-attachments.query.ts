import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { writerOf, writerSchema } from '../../../../utils/user.util';
import { Db } from '../../../framework/database';
import {
  attachmentTypesOffered,
  CALL_FOR_APPLICATIONS_ATTACHMENT_TYPES,
  callForApplicationsAttachmentTypeOf,
  canRemove,
  signsDocument,
  takesOnlyPdf,
  takesSeveralFiles,
} from '../../domain/call-for-applications-attachments';
import { documentStatusOf } from '../../domain/call-for-applications-document';

@Injectable()
export class ListCallForApplicationsAttachmentsQuery {
  constructor(private readonly db: Db) {}

  @Transactional()
  async handle(query: {
    actor: { isAdmin: boolean };
    callId: string;
  }): Promise<ListedCallForApplicationsAttachmentsDto> {
    const call = await this.db.tx.callForApplications.findUnique({
      select: {
        attachments: {
          // files added together share the same time: their name orders them
          orderBy: [{ file: { createdAt: 'asc' } }, { file: { name: 'asc' } }, { fileId: 'asc' }],
          select: {
            file: {
              select: {
                createdAt: true,
                createdBy: { select: { firstName: true, id: true, lastName: true } },
                id: true,
                name: true,
                sizeInBytes: true,
              },
            },
            type: true,
          },
        },
        document: { select: { pdfId: true, signedVersionOutdated: true } },
        status: true,
      } satisfies Prisma.CallForApplicationsSelect,
      where: { id: query.callId },
    });
    if (!call) throw new NotFoundException();

    const documentStatus = call.document && documentStatusOf(call.status, call.document, call.attachments);
    const attachments = call.attachments.map(({ file, type }) => ({
      addedAt: file.createdAt.toISOString(),
      addedBy: writerOf(file.createdBy),
      canRemove: canRemove(call, query.actor, type),
      id: file.id,
      name: file.name,
      size: file.sizeInBytes,
      type: callForApplicationsAttachmentTypeOf(type),
    }));
    const signedDocument = attachments.find(({ type }) => signsDocument(type.id)) ?? null;
    return {
      items: attachments.filter((attachment) => attachment !== signedDocument),
      signedDocument,
      types: attachmentTypesOffered(documentStatus).map((type) => ({
        multiple: takesSeveralFiles(type),
        pdfOnly: takesOnlyPdf(type),
        replaces:
          signedDocument?.type.id === type ? { id: signedDocument.id, name: signedDocument.name } : null,
        type: callForApplicationsAttachmentTypeOf(type),
      })),
    };
  }
}

const attachmentTypeSchema = z.object({
  id: z.enum(CALL_FOR_APPLICATIONS_ATTACHMENT_TYPES),
  label: z.string(),
});

const attachmentSchema = z.object({
  addedAt: z.iso.datetime(),
  addedBy: writerSchema,
  /** the signed version of a published call is replaced, never removed */
  canRemove: z.boolean(),
  id: z.uuid(),
  name: z.string(),
  size: z.number().int().nullable(),
  type: attachmentTypeSchema,
});

export class ListedCallForApplicationsAttachmentsDto extends createZodDto(
  z.object({
    /** the annexes, without the signed document */
    items: z.array(attachmentSchema),
    signedDocument: attachmentSchema.nullable(),
    /** the types a new attachment may take */
    types: z.array(
      z.object({
        multiple: z.boolean(),
        pdfOnly: z.boolean(),
        /** the file a new one of this type replaces */
        replaces: z.object({ id: z.uuid(), name: z.string() }).nullable(),
        type: attachmentTypeSchema,
      }),
    ),
  }),
) {}
