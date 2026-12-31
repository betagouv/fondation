import z from 'zod';

import { isDefined } from '../../../../utils/is-defined';

const NOTICE_DE_RESTITUTION_STATUSES = ['DRAFT', 'VALIDATED'] as const;

export type NoticeDeRestitutionStatus = (typeof NOTICE_DE_RESTITUTION_STATUSES)[number];

export const noticeDeRestitutionStatusSchema = z.enum(NOTICE_DE_RESTITUTION_STATUSES);

/** reading a notice writes its html and every edit drops its pdf, so the stored pdf alone tells a validated notice */
export function noticeDeRestitutionStatusOf(noticeDeRestitution: {
  pdfId: string | null;
}): NoticeDeRestitutionStatus {
  return isDefined(noticeDeRestitution.pdfId) ? 'VALIDATED' : 'DRAFT';
}
