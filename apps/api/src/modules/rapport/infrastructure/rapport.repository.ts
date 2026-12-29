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
  Rapport,
  RapportAttachmentDetached,
  RapportFilesAttached,
  RapportRuleValidationUpdated,
  RapportUpdated,
} from '../domain/rapport';
import { rapportLock } from '../domain/rapport-lock';

@Injectable()
export class RapportRepository {
  private readonly logger = new Logger(RapportRepository.name);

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
  }): Promise<Rapport> {
    const rapport = await this.db.tx.rapport.findUnique({
      select: { id: true, sessionId: true } satisfies Prisma.RapportSelect,
      where: { id: props.id, isDeleted: false, rapporteurId: props.rapporteurId },
    });
    if (!rapport) throw new NotFoundException();

    const state = await this.sessions.internalFindSessionState({ sessionId: rapport.sessionId });
    const lock = rapportLock({ isOpen: state === 'OPEN' }, props);
    if (lock) {
      this.logger.warn(
        `rapport ${rapport.id} is locked: ${lock.toLowerCase()}, session ${state.toLowerCase()}`,
      );
      throw new ForbiddenException();
    }

    return Rapport.from({ id: rapport.id });
  }

  @Transactional(Propagation.Mandatory)
  async persist(rapport: Rapport): Promise<void> {
    for (const message of rapport.messages) {
      if (message instanceof RapportFilesAttached) {
        await this.persistRapportFilesAttached(message);
      } else if (message instanceof RapportAttachmentDetached) {
        await this.persistRapportAttachmentDetached(message);
      } else if (message instanceof RapportUpdated) {
        await this.persistRapportUpdated(message);
      } else if (message instanceof RapportRuleValidationUpdated) {
        await this.persistRapportRuleValidationUpdated(message);
      } else {
        assertNever(message);
      }
    }
  }

  /** the screenshots follow the comment instead, see syncScreenshotsWith */
  private async persistRapportAttachmentDetached(message: RapportAttachmentDetached) {
    const primaryKey = { fileId: message.fileId, rapportId: message.id };
    const attachment = await this.db.tx.rapportFile.findUnique({
      select: { file: { select: { id: true, path: true } } } satisfies Prisma.RapportFileSelect,
      where: { primaryKey, usage: 'ATTACHMENT' },
    });
    if (!attachment) return;

    await this.db.tx.rapportFile.delete({ where: { primaryKey } });

    this.files.delete([attachment.file]);
  }

  private async persistRapportFilesAttached(message: RapportFilesAttached) {
    await this.db.tx.rapportFile.createMany({
      data: message.files.map(({ id }) => ({
        fileId: id,
        rapportId: message.id,
        usage: message.usage,
      })),
    });
  }

  private async persistRapportUpdated(message: RapportUpdated) {
    await this.db.tx.rapport.update({
      data: { comment: message.data.comment, state: message.data.status },
      where: { id: message.id },
    });
    if (message.data.comment !== undefined) {
      await this.syncScreenshotsWith({ comment: message.data.comment, rapportId: message.id });
    }
  }

  private async syncScreenshotsWith(message: { comment: string; rapportId: string }) {
    const embedded = [...fileIdsReferencedIn(message.comment)];
    const screenshots = { rapportId: message.rapportId, usage: 'EMBEDDED_SCREENSHOT' as const };

    await this.db.tx.rapportFile.updateMany({
      data: { detachedAt: this.clock.now() },
      where: { ...screenshots, detachedAt: null, fileId: { notIn: embedded } },
    });
    await this.db.tx.rapportFile.updateMany({
      data: { detachedAt: null },
      where: { ...screenshots, detachedAt: { not: null }, fileId: { in: embedded } },
    });
  }

  private async persistRapportRuleValidationUpdated(message: RapportRuleValidationUpdated) {
    return this.db.tx.rapport.update({
      where: { id: message.id },
      data: {
        rapportRules: {
          update: {
            where: { id: message.ruleId },
            data: { validated: message.isValidated },
          },
        },
      },
    });
  }
}
