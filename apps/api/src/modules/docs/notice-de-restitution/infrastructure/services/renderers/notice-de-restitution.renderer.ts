import { Injectable } from '@nestjs/common';

import { noticeDeRestitutionTemplate } from './notice-de-restitution.html';

export type NoticeDeRestitutionRenderContext = typeof noticeDeRestitutionTemplate.$type;

@Injectable()
export class NoticeDeRestitutionRenderer {
  html(context: NoticeDeRestitutionRenderContext): string {
    return noticeDeRestitutionTemplate.render(context);
  }
}
