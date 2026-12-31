import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { Db } from '../../framework/database';

@Injectable()
export class CandidatureAttachmentRepository {
  constructor(private readonly db: Db) {}

  async isReceived({ id }: { id: string }): Promise<boolean> {
    const received = await this.db.tx.candidatureAttachment.findUnique({
      select: { id: true } satisfies Prisma.CandidatureAttachmentSelect,
      where: { id },
    });

    return received !== null;
  }

  /** false when another sending of the same attachment was added first */
  @Transactional(Propagation.Mandatory)
  async add(attachment: { fileId: string; id: string; receivedAt: Date }): Promise<boolean> {
    const { count } = await this.db.tx.candidatureAttachment.createMany({
      data: [attachment],
      skipDuplicates: true,
    });

    return count > 0;
  }
}
