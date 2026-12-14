import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { formatDate } from 'date-fns';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Db } from '../../../framework/database';
import {
  callForApplicationsHeadingOf,
  callForApplicationsTitleOf,
  DocumentDatesRequired,
} from '../../domain/call-for-applications';
import { signatoryOf } from '../../domain/call-for-applications-document';
import { printedRecipientsOf, proposedRecipientsOf } from '../../domain/call-for-applications-recipients';
import { callForApplicationsDocumentHtml } from '../document/call-for-applications-document.html';
import { CALL_SELECT, callOf } from '../queries/call-for-applications-item';

@Injectable()
export class CallForApplicationsDocumentHtmlFinder {
  constructor(private readonly db: Db) {}

  @Transactional(Propagation.Mandatory)
  async find({ callId }: { callId: string }): Promise<{ fileName: string; html: string }> {
    const row = await this.db.tx.callForApplications.findUnique({
      select: {
        ...CALL_SELECT,
        document: {
          select: {
            date: true,
            html: true,
            pdfId: true,
            recipients: { select: { gender: true, office: true } },
            signatory: true,
            signedVersionOutdated: true,
          },
        },
      } satisfies Prisma.CallForApplicationsSelect,
      where: { id: callId },
    });
    if (!row?.document) throw new NotFoundException();
    if (!row.deadline) throw new DocumentDatesRequired();

    const call = callOf(row);
    const title = signatoryOf(call.type, row.document.signatory);
    const holders = await this.db.tx.user.findMany({
      select: {
        displayTitle: true,
        firstName: true,
        gender: true,
        lastName: true,
        title: true,
      } satisfies Prisma.UserSelect,
      where: { title: { in: [title, 'PRESIDENT_SIEGE'] } },
    });
    const signatory = holders.find((holder) => holder.title === title);
    const proposed = await this.db.tx.callForApplicationsRecipient.findMany({
      select: { gender: true, office: true } satisfies Prisma.CallForApplicationsRecipientSelect,
    });
    const date = DateOnly.fromUtcDate(row.document.date);
    const heading = callForApplicationsHeadingOf(call.type);
    return {
      fileName: `${heading} - ${formatDate(date.toLocalStartOfDay(), 'dd-MM-yyyy')}.pdf`,
      html: callForApplicationsDocumentHtml({
        date,
        deadline: DateOnly.fromUtcDate(row.deadline),
        edited: row.document.html,
        guidelinesAdaptations: call.courts.filter(({ adaptsGuidelines }) => adaptsGuidelines),
        guidelinesAdaptedPositions: call.guidelinesAdaptedPositions,
        presidentGender: holders.find((holder) => holder.title === 'PRESIDENT_SIEGE')?.gender ?? null,
        profiledPositions: call.profiledPositions,
        recipients: printedRecipientsOf(row.document.recipients, proposedRecipientsOf(proposed)),
        signatory: { holder: signatory ?? null, title },
        targetCourts: call.courts,
        targetCourtTypes: call.targetCourtTypes,
        targetPositions: call.targetPositions,
        title: callForApplicationsTitleOf(call),
        type: call.type,
      }),
    };
  }
}
