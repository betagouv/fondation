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
  fonctionDuDestinataireOf,
  FONCTIONS_DES_DESTINATAIRES,
  printedDestinatairesOf,
  proposedDestinatairesOf,
} from '../../domain/appel-a-candidatures-destinataires';
import {
  APPEL_A_CANDIDATURES_SIGNATAIRES,
  appelACandidaturesDocumentStatusOf,
  canDeleteDocument,
  canEditDocument,
  canValidateDocument,
  DOCUMENT_ACTIONS,
  DOCUMENT_METADATA,
  documentEditNeedsConfirmation,
  documentStatusOf,
  documentTraceOf,
  printedMetadataOf,
  signataireOf,
} from '../../domain/appel-a-candidatures-document';
import { appelACandidaturesDocumentStatusSchema } from '../appel-a-candidatures.dto';
import { APPEL_A_CANDIDATURES_DOCUMENT_HEADINGS } from '../document/appel-a-candidatures-document.html';
import { SIGNED_DOCUMENT_SELECT } from '../signed-document.select';

@Injectable()
export class FindAppelACandidaturesDocumentQuery {
  constructor(
    private readonly db: Db,
    private readonly files: Files,
  ) {}

  @Transactional()
  async handle(query: {
    actor: { id: string; isAdmin: boolean };
    appelId: string;
  }): Promise<FoundAppelACandidaturesDocumentDto> {
    const appel = await this.db.tx.appelACandidatures.findUnique({
      select: {
        attachments: SIGNED_DOCUMENT_SELECT,
        document: {
          select: {
            date: true,
            destinataires: { select: { fonction: true, gender: true } },
            html: true,
            outdated: true,
            pdfId: true,
            signataire: true,
          },
        },
        signedVersionOutdated: true,
        status: true,
        type: true,
      } satisfies Prisma.AppelACandidaturesSelect,
      where: { id: query.appelId },
    });
    if (!appel?.document) throw new NotFoundException();

    const user = await this.db.tx.user.findUnique({
      select: { fonctionAuCsm: true } satisfies Prisma.UserSelect,
      where: { id: query.actor.id },
    });
    const changes = await this.db.tx.appelACandidaturesChange.findMany({
      orderBy: [{ at: 'desc' }, { id: 'asc' }],
      select: {
        action: true,
        at: true,
        author: { select: { firstName: true, id: true, lastName: true } },
      } satisfies Prisma.AppelACandidaturesChangeSelect,
      where: { action: { in: [...DOCUMENT_ACTIONS] }, appelId: query.appelId },
    });
    const trace = documentTraceOf(changes);
    const traced = (change: (typeof changes)[number] | null) =>
      change && { at: change.at.toISOString(), by: writerOf(change.author) };

    const proposed = await this.db.tx.appelACandidaturesDestinataire.findMany({
      select: { fonction: true, gender: true } satisfies Prisma.AppelACandidaturesDestinataireSelect,
    });
    const destinataires = printedDestinatairesOf(
      appel.document.destinataires,
      proposedDestinatairesOf(proposed),
    );
    const { pdfId } = appel.document;
    const document = { status: documentStatusOf(appel, appel.document, appel.attachments) };
    const pdfUrl = pdfId ? (await this.files.getPublicUrls([pdfId]))[pdfId] : undefined;
    return {
      canDelete: canDeleteDocument(appel, document),
      canEdit: canEditDocument(appel, document, query.actor),
      canValidate: canValidateDocument(document, {
        fonctionAuCsm: user?.fonctionAuCsm ?? null,
        isAdmin: query.actor.isAdmin,
      }),
      date: DateOnly.fromUtcDate(appel.document.date).toJson(),
      destinataires: FONCTIONS_DES_DESTINATAIRES.flatMap((id) =>
        destinataires
          .filter(({ fonction }) => fonction === id)
          .map(({ gender }) => ({ civility: gender, id, ...fonctionDuDestinataireOf(id) })),
      ),
      editNeedsConfirmation: documentEditNeedsConfirmation(document),
      headings: [...APPEL_A_CANDIDATURES_DOCUMENT_HEADINGS[appel.type]],
      isEdited: appel.document.html !== null,
      isOutdated: appel.document.outdated,
      pdfUrl: pdfUrl?.toString() ?? null,
      printedFields: [...printedMetadataOf(appel.type)],
      signataire: signataireOf(appel.type, appel.document.signataire),
      status: appelACandidaturesDocumentStatusOf(document.status),
      trace: {
        generated: traced(trace.generated),
        updated: traced(trace.updated),
        // a change sends a validated document back to draft
        validated: pdfId ? traced(trace.validated) : null,
      },
    };
  }
}

export class FoundAppelACandidaturesDocumentDto extends createZodDto(
  z.object({
    canDelete: z.boolean(),
    canEdit: z.boolean(),
    canValidate: z.boolean(),
    date: dateOnlyJsonSchema,
    destinataires: z.array(
      z.object({
        civility: z.enum(GenderEnum),
        civilities: z.array(z.object({ id: z.enum(GenderEnum), label: z.string(), line: z.string() })),
        id: z.enum(FONCTIONS_DES_DESTINATAIRES),
        name: z.string(),
      }),
    ),
    editNeedsConfirmation: z.boolean(),
    headings: z.array(z.object({ label: z.string(), level: z.union([z.literal(2), z.literal(3)]) })),
    isEdited: z.boolean(),
    isOutdated: z.boolean(),
    pdfUrl: z.url().nullable(),
    /** changing one of them replaces a text rewritten by hand */
    printedFields: z.array(z.enum(DOCUMENT_METADATA)),
    signataire: z.enum(APPEL_A_CANDIDATURES_SIGNATAIRES),
    status: appelACandidaturesDocumentStatusSchema,
    trace: z.object({
      generated: lastChangeSchema.nullable(),
      updated: lastChangeSchema.nullable(),
      validated: lastChangeSchema.nullable(),
    }),
  }),
) {}
