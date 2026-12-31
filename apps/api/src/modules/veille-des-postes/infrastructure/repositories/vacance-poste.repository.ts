import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertNever } from '../../../../utils/assert-never';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { Files } from '../../../framework/files';
import {
  hasLapsed,
  VacancePoste,
  VacancePosteAttachmentRemoved,
  VacancePosteAttachmentRenamed,
  VacancePosteDeclared,
  VacancePosteWithdrawn,
} from '../../domain/vacance-poste';
import { HeldPosteFinder } from '../finders/held-poste.finder';

@Injectable()
export class VacancePosteRepository {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly files: Files,
    private readonly heldPostes: HeldPosteFinder,
  ) {}

  /**
   * the vacances whose magistrat LOLFI moved or let go: no route reaches them any more and their documents
   * (death certificates or disciplinary decisions) would stay for nothing
   */
  @Transactional(Propagation.Mandatory)
  async deleteLapsed(): Promise<number> {
    const vacances = await this.db.tx.vacancePoste.findMany({
      select: {
        attachments: { select: { file: { select: { id: true, path: true } } } },
        magistrat: { select: { currentPosteId: true, status: true } },
        magistratId: true,
        posteId: true,
      } satisfies Prisma.VacancePosteSelect,
    });

    const lapsed = vacances.filter((vacance) => hasLapsed(vacance, vacance.magistrat));
    if (lapsed.length === 0) return 0;

    await this.db.tx.vacancePoste.deleteMany({
      where: {
        OR: lapsed.map(({ magistratId, posteId }) => ({ magistratId, posteId })),
      },
    });
    this.files.delete(lapsed.flatMap(({ attachments }) => attachments.map(({ file }) => file)));

    return lapsed.length;
  }

  /** the vacance of the poste the magistrat holds today (declared or not) */
  @Transactional(Propagation.Mandatory)
  async find({ magistratId }: { magistratId: string }): Promise<VacancePoste> {
    const { posteId } = await this.heldPostes.byMagistrat({ magistratId });
    const vacance = await this.db.tx.vacancePoste.findUnique({
      select: { attachments: { select: { fileId: true } } } satisfies Prisma.VacancePosteSelect,
      where: { primaryKey: { magistratId, posteId } },
    });

    return VacancePoste.from({
      attachmentIds: vacance?.attachments.map(({ fileId }) => fileId) ?? null,
      magistratId,
      posteId,
    });
  }

  @Transactional(Propagation.Mandatory)
  async persist(vacance: VacancePoste): Promise<void> {
    for (const message of vacance.messages) {
      if (message instanceof VacancePosteAttachmentRemoved) await this.persistAttachmentRemoved(message);
      else if (message instanceof VacancePosteAttachmentRenamed) await this.persistAttachmentRenamed(message);
      else if (message instanceof VacancePosteDeclared) await this.persistDeclared(message);
      else if (message instanceof VacancePosteWithdrawn) await this.persistWithdrawn(message);
      else assertNever(message);
    }
  }

  private async persistAttachmentRemoved(message: VacancePosteAttachmentRemoved) {
    const { file } = await this.db.tx.vacancePosteAttachment.delete({
      select: { file: { select: { id: true, path: true } } } satisfies Prisma.VacancePosteAttachmentSelect,
      where: {
        primaryKey: {
          fileId: message.fileId,
          magistratId: message.magistratId,
          posteId: message.posteId,
        },
      },
    });
    this.files.delete([file]);
  }

  private async persistAttachmentRenamed(message: VacancePosteAttachmentRenamed) {
    await this.files.rename({ id: message.fileId, name: message.name });
  }

  private async persistDeclared(message: VacancePosteDeclared) {
    const declaration = {
      authorId: message.authorId,
      reason: message.reason,
      reasonDetail: message.reasonDetail,
      startDate: message.startDate.toDate(),
      updatedAt: this.clock.now(),
    };
    await this.db.tx.vacancePoste.upsert({
      create: { ...declaration, magistratId: message.magistratId, posteId: message.posteId },
      update: declaration,
      where: { primaryKey: { magistratId: message.magistratId, posteId: message.posteId } },
    });
    await this.db.tx.vacancePosteAttachment.createMany({
      data: message.fileIds.map((fileId) => ({
        fileId,
        magistratId: message.magistratId,
        posteId: message.posteId,
      })),
    });
  }

  private async persistWithdrawn(message: VacancePosteWithdrawn) {
    const { attachments } = await this.db.tx.vacancePoste.delete({
      select: {
        attachments: { select: { file: { select: { id: true, path: true } } } },
      } satisfies Prisma.VacancePosteSelect,
      where: { primaryKey: { magistratId: message.magistratId, posteId: message.posteId } },
    });
    this.files.delete(attachments.map(({ file }) => file));
  }
}
