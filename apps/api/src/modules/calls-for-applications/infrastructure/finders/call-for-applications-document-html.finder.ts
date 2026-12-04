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
        document: { select: { date: true, html: true, pdfId: true } },
      } satisfies Prisma.CallForApplicationsSelect,
      where: { id: callId },
    });
    if (!row?.document) throw new NotFoundException();
    if (!row.deadline) throw new DocumentDatesRequired();

    const president = await this.db.tx.user.findUnique({
      select: { firstName: true, gender: true, lastName: true } satisfies Prisma.UserSelect,
      where: { title: 'PRESIDENT_SIEGE' },
    });
    const call = callOf(row);
    const date = DateOnly.fromUtcDate(row.document.date);
    const heading = callForApplicationsHeadingOf(call.type);
    return {
      fileName: `${heading} - ${formatDate(date.toLocalStartOfDay(), 'dd-MM-yyyy')}.pdf`,
      html: callForApplicationsDocumentHtml({
        date,
        deadline: DateOnly.fromUtcDate(row.deadline),
        edited: row.document.html,
        guidelinesAdaptations: call.courts.filter(({ adaptsGuidelines }) => adaptsGuidelines),
        heading,
        president,
        targetCourts: call.courts,
        title: callForApplicationsTitleOf(call),
        type: call.type,
      }),
    };
  }
}
