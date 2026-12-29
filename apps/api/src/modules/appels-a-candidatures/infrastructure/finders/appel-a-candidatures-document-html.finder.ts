import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { formatDate } from 'date-fns';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Db } from '../../../framework/database';
import {
  appelACandidaturesHeadingOf,
  appelACandidaturesTitleOf,
  DocumentDatesRequired,
} from '../../domain/appel-a-candidatures';
import { signatoryOf } from '../../domain/appel-a-candidatures-document';
import { printedRecipientsOf, proposedRecipientsOf } from '../../domain/appel-a-candidatures-recipients';
import { appelACandidaturesDocumentHtml } from '../document/appel-a-candidatures-document.html';
import { APPEL_SELECT, appelOf } from '../queries/appel-a-candidatures-item';

@Injectable()
export class AppelACandidaturesDocumentHtmlFinder {
  constructor(private readonly db: Db) {}

  @Transactional(Propagation.Mandatory)
  async find({ appelId }: { appelId: string }): Promise<{ fileName: string; html: string }> {
    const row = await this.db.tx.appelACandidatures.findUnique({
      select: {
        ...APPEL_SELECT,
        document: {
          select: {
            date: true,
            html: true,
            pdfId: true,
            recipients: { select: { gender: true, office: true } },
            signatory: true,
          },
        },
      } satisfies Prisma.AppelACandidaturesSelect,
      where: { id: appelId },
    });
    if (!row?.document) throw new NotFoundException();
    if (!row.deadline) throw new DocumentDatesRequired();

    const appel = appelOf(row);
    const fonctionAuCsm = signatoryOf(appel.type, row.document.signatory);
    const holders = await this.db.tx.user.findMany({
      select: {
        firstName: true,
        fonctionAuCsm: true,
        gender: true,
        lastName: true,
        titre: true,
      } satisfies Prisma.UserSelect,
      where: { fonctionAuCsm: { in: [fonctionAuCsm, 'PRESIDENT_SIEGE'] } },
    });
    const signatory = holders.find((holder) => holder.fonctionAuCsm === fonctionAuCsm);
    const proposed = await this.db.tx.appelACandidaturesRecipient.findMany({
      select: { gender: true, office: true } satisfies Prisma.AppelACandidaturesRecipientSelect,
    });
    const date = DateOnly.fromUtcDate(row.document.date);
    const heading = appelACandidaturesHeadingOf(appel.type);
    return {
      fileName: `${heading} - ${formatDate(date.toLocalStartOfDay(), 'dd-MM-yyyy')}.pdf`,
      html: appelACandidaturesDocumentHtml({
        date,
        deadline: DateOnly.fromUtcDate(row.deadline),
        edited: row.document.html,
        guidelinesAdaptations: appel.juridictions.filter(({ adaptsGuidelines }) => adaptsGuidelines),
        presidentGender: holders.find((holder) => holder.fonctionAuCsm === 'PRESIDENT_SIEGE')?.gender ?? null,
        recipients: printedRecipientsOf(row.document.recipients, proposedRecipientsOf(proposed)),
        signatory: { fonctionAuCsm, holder: signatory ?? null },
        targetJuridictions: appel.juridictions,
        targetJuridictionTypes: appel.targetJuridictionTypes,
        targetPositions: appel.targetPositions,
        title: appelACandidaturesTitleOf(appel),
        type: appel.type,
      }),
    };
  }
}
