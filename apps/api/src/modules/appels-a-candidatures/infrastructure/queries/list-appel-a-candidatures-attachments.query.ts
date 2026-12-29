import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { writerOf, writerSchema } from '../../../../utils/user.util';
import { Db } from '../../../framework/database';
import {
  additionRefusalOf,
  APPEL_A_CANDIDATURES_ATTACHMENT_TYPES,
  appelACandidaturesAttachmentTypeOf,
  canRemove,
  signsDocument,
  takesOnlyPdf,
  takesSeveralFiles,
} from '../../domain/appel-a-candidatures-attachments';

@Injectable()
export class ListAppelACandidaturesAttachmentsQuery {
  constructor(private readonly db: Db) {}

  @Transactional()
  async handle(query: {
    actor: { isAdmin: boolean };
    appelId: string;
    today: DateOnly;
  }): Promise<ListedAppelACandidaturesAttachmentsDto> {
    const appel = await this.db.tx.appelACandidatures.findUnique({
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
        deadline: true,
        publishedOn: true,
        status: true,
        targetPositions: { select: { precision: true, profiled: true } },
      } satisfies Prisma.AppelACandidaturesSelect,
      where: { id: query.appelId },
    });
    if (!appel) throw new NotFoundException();

    const attachments = appel.attachments.map(({ file, type }) => ({
      addedAt: file.createdAt.toISOString(),
      addedBy: writerOf(file.createdBy),
      canRemove: canRemove(appel, query.actor, type),
      id: file.id,
      name: file.name,
      size: file.sizeInBytes,
      type: appelACandidaturesAttachmentTypeOf(type),
    }));
    const signedDocument = attachments.find(({ type }) => signsDocument(type.id)) ?? null;
    const metadata = {
      deadline: DateOnly.fromOptionalUtcDate(appel.deadline),
      publishedOn: DateOnly.fromOptionalUtcDate(appel.publishedOn),
      signed: signedDocument !== null,
      status: appel.status,
      targetPositions: appel.targetPositions,
    };
    return {
      items: attachments.filter((attachment) => attachment !== signedDocument),
      signedDocument,
      types: APPEL_A_CANDIDATURES_ATTACHMENT_TYPES.map((type) => ({
        additionRefusal: additionRefusalOf(metadata, type, query.today),
        multiple: takesSeveralFiles(type),
        pdfOnly: takesOnlyPdf(type),
        replaces:
          signedDocument?.type.id === type ? { id: signedDocument.id, name: signedDocument.name } : null,
        type: appelACandidaturesAttachmentTypeOf(type),
      })),
    };
  }
}

const attachmentTypeSchema = z.object({
  id: z.enum(APPEL_A_CANDIDATURES_ATTACHMENT_TYPES),
  label: z.string(),
});

const attachmentSchema = z.object({
  addedAt: z.iso.datetime(),
  addedBy: writerSchema,
  /** the signed version of a published appel is replaced, never removed */
  canRemove: z.boolean(),
  id: z.uuid(),
  name: z.string(),
  size: z.number().int().nullable(),
  type: attachmentTypeSchema,
});

export class ListedAppelACandidaturesAttachmentsDto extends createZodDto(
  z.object({
    /** the annexes, without the signed document */
    items: z.array(attachmentSchema),
    signedDocument: attachmentSchema.nullable(),
    /** the types a new attachment may take */
    types: z.array(
      z.object({
        /** why no file of this type can be added yet */
        additionRefusal: z.string().nullable(),
        multiple: z.boolean(),
        pdfOnly: z.boolean(),
        /** the file a new one of this type replaces */
        replaces: z.object({ id: z.uuid(), name: z.string() }).nullable(),
        type: attachmentTypeSchema,
      }),
    ),
  }),
) {}
