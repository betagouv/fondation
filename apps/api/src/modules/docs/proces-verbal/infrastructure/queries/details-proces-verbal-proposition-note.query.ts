import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';
import { ProcesVerbalVersionFinder } from '../finders/proces-verbal-version.finder';
import { EditedProcesVerbalPropositionNoteDto } from '../proces-verbaux.dto';
import { procesVerbalPropositionNote } from '../services/renderers/proces-verbal-note.html';

@Injectable()
export class DetailsProcesVerbalPropositionNoteQuery {
  constructor(
    private readonly db: Db,
    private readonly procesVerbalVersionFinder: ProcesVerbalVersionFinder,
  ) {}

  @Transactional()
  async handle(query: {
    procesVerbalId: string;
    propositionId: string;
  }): Promise<EditedProcesVerbalPropositionNoteDto> {
    const proposition = await this.db.tx.procesVerbalProposition.findFirst({
      select: {
        membresDeportes: true,
        note: true,
        noteEditedAt: true,
        noteEditor: { select: { firstName: true, id: true, lastName: true } },
        noteOutdatedBy: true,
        noteStatus: true,
      } satisfies Prisma.ProcesVerbalPropositionSelect,
      where: {
        propositionId: query.propositionId,
        versionId: await this.procesVerbalVersionFinder.latest(query),
      },
    });

    if (!proposition) throw new NotFoundException();

    return procesVerbalPropositionNote(proposition);
  }
}
