import { Propagation, Transactional } from '@nestjs-cls/transactional';
import {
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { assertNever } from '../../../utils/assert-never';
import { fileIdsReferencedIn } from '../../../utils/rich-text-html';
import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';
import { Files } from '../../framework/files';
import { TransparenceService } from '../../session/transparence/infrastructure/transparence.service';
import type { Impersonation } from '../../shared/policies/personal-content.policies';
import {
  Report,
  ReportAttachmentDetached,
  ReportFilesAttached,
  ReportRuleValidationUpdated,
  ReportUpdated,
} from '../domain/report';
import { reportLock } from '../domain/report-lock';

@Injectable()
export class ReportRepository {
  private readonly logger = new Logger(ReportRepository.name);

  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly files: Files,
    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  async find(props: {
    id: string;
    impersonation: Impersonation | undefined;
    rapporteurId: string;
  }): Promise<Report> {
    const report = await this.db.tx.report.findUnique({
      select: { id: true, sessionId: true } satisfies Prisma.ReportSelect,
      where: { id: props.id, isDeleted: false, rapporteurId: props.rapporteurId },
    });
    if (!report) throw new NotFoundException();

    const state = await this.sessions.internalFindSessionState({ sessionId: report.sessionId });
    const lock = reportLock({ isOpen: state === 'OPEN' }, props);
    if (lock) {
      this.logger.warn(
        `report ${report.id} is locked: ${lock.toLowerCase()}, session ${state.toLowerCase()}`,
      );
      throw new ForbiddenException();
    }

    return Report.from({ id: report.id });
  }

  @Transactional(Propagation.Mandatory)
  async persist(report: Report): Promise<void> {
    for (const message of report.messages) {
      if (message instanceof ReportFilesAttached) {
        await this.persistReportFilesAttached(message);
      } else if (message instanceof ReportAttachmentDetached) {
        await this.persistReportAttachmentDetached(message);
      } else if (message instanceof ReportUpdated) {
        await this.persistReportUpdated(message);
      } else if (message instanceof ReportRuleValidationUpdated) {
        await this.persistReportRuleValidationUpdated(message);
      } else {
        assertNever(message);
      }
    }
  }

  /** the screenshots follow the comment instead, see syncScreenshotsWith */
  private async persistReportAttachmentDetached(message: ReportAttachmentDetached) {
    const primaryKey = { fileId: message.fileId, reportId: message.id };
    const attachment = await this.db.tx.reportFile.findUnique({
      select: { file: { select: { id: true, path: true } } } satisfies Prisma.ReportFileSelect,
      where: { primaryKey, usage: 'ATTACHMENT' },
    });
    if (!attachment) return;

    await this.db.tx.reportFile.delete({ where: { primaryKey } });

    this.files.delete([attachment.file]);
  }

  private async persistReportFilesAttached(message: ReportFilesAttached) {
    await this.db.tx.reportFile.createMany({
      data: message.files.map(({ id }) => ({
        fileId: id,
        reportId: message.id,
        usage: message.usage,
      })),
    });
  }

  private async persistReportUpdated(message: ReportUpdated) {
    await this.db.tx.report.update({
      data: { comment: message.data.comment, state: message.data.status },
      where: { id: message.id },
    });
    if (message.data.comment !== undefined) {
      await this.syncScreenshotsWith({ comment: message.data.comment, reportId: message.id });
    }
  }

  private async syncScreenshotsWith(message: { comment: string; reportId: string }) {
    const embedded = [...fileIdsReferencedIn(message.comment)];
    const screenshots = { reportId: message.reportId, usage: 'EMBEDDED_SCREENSHOT' as const };

    await this.db.tx.reportFile.updateMany({
      data: { detachedAt: this.clock.now() },
      where: { ...screenshots, detachedAt: null, fileId: { notIn: embedded } },
    });
    await this.db.tx.reportFile.updateMany({
      data: { detachedAt: null },
      where: { ...screenshots, detachedAt: { not: null }, fileId: { in: embedded } },
    });
  }

  private async persistReportRuleValidationUpdated(message: ReportRuleValidationUpdated) {
    return this.db.tx.report.update({
      where: { id: message.id },
      data: {
        reportRules: {
          update: {
            where: { id: message.ruleId },
            data: { validated: message.isValidated },
          },
        },
      },
    });
  }
}
