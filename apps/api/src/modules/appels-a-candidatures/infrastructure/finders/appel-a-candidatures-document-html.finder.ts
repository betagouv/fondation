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
import {
  printedDestinatairesOf,
  proposedDestinatairesOf,
} from '../../domain/appel-a-candidatures-destinataires';
import { signataireOf } from '../../domain/appel-a-candidatures-document';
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
            destinataires: { select: { fonction: true, gender: true } },
            html: true,
            pdfId: true,
            signataire: true,
          },
        },
      } satisfies Prisma.AppelACandidaturesSelect,
      where: { id: appelId },
    });
    if (!row?.document) throw new NotFoundException();
    if (!row.deadline) throw new DocumentDatesRequired();

    const appel = appelOf(row);
    const fonctionAuCsm = signataireOf(appel.type, row.document.signataire);
    const users = await this.db.tx.user.findMany({
      select: {
        firstName: true,
        fonctionAuCsm: true,
        gender: true,
        lastName: true,
        titre: true,
      } satisfies Prisma.UserSelect,
      where: { fonctionAuCsm: { in: [fonctionAuCsm, 'PRESIDENT_SIEGE'] } },
    });
    const signataire = users.find((user) => user.fonctionAuCsm === fonctionAuCsm);
    const proposed = await this.db.tx.appelACandidaturesDestinataire.findMany({
      select: { fonction: true, gender: true } satisfies Prisma.AppelACandidaturesDestinataireSelect,
    });
    const date = DateOnly.fromUtcDate(row.document.date);
    const heading = appelACandidaturesHeadingOf(appel.type);
    return {
      fileName: `${heading} - ${formatDate(date.toLocalStartOfDay(), 'dd-MM-yyyy')}.pdf`,
      html: appelACandidaturesDocumentHtml({
        date,
        deadline: DateOnly.fromUtcDate(row.deadline),
        destinataires: printedDestinatairesOf(row.document.destinataires, proposedDestinatairesOf(proposed)),
        edited: row.document.html,
        lignesDirectricesDeGestionAdaptations: appel.juridictions.filter(
          ({ adaptsLignesDirectricesDeGestion }) => adaptsLignesDirectricesDeGestion,
        ),
        presidentGender: users.find((user) => user.fonctionAuCsm === 'PRESIDENT_SIEGE')?.gender ?? null,
        signataire: { fonctionAuCsm, user: signataire ?? null },
        targetJuridictions: appel.juridictions,
        targetJuridictionTypes: appel.targetJuridictionTypes,
        targetPostes: appel.targetPostes,
        title: appelACandidaturesTitleOf(appel),
        type: appel.type,
      }),
    };
  }
}
