import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';
import { ProcesVerbalVersionFinder } from '../finders/proces-verbal-version.finder';
import { EditedProcesVerbalFileNoteDto } from '../proces-verbaux.dto';
import { procesVerbalFileNote } from '../services/renderers/proces-verbal-note.html';

@Injectable()
export class DetailsProcesVerbalFileNoteQuery {
  constructor(
    private readonly db: Db,
    private readonly procesVerbalVersionFinder: ProcesVerbalVersionFinder,
  ) {}

  @Transactional()
  async handle(query: {
    nominationFileId: string;
    procesVerbalId: string;
  }): Promise<EditedProcesVerbalFileNoteDto> {
    const file = await this.db.tx.procesVerbalNominationFile.findFirst({
      select: {
        membresDeportes: true,
        note: true,
        noteEditedAt: true,
        noteEditor: { select: { firstName: true, id: true, lastName: true } },
        noteOutdatedBy: true,
        noteStatus: true,
      } satisfies Prisma.ProcesVerbalNominationFileSelect,
      where: {
        nominationFileId: query.nominationFileId,
        versionId: await this.procesVerbalVersionFinder.latest(query),
      },
    });

    if (!file) throw new NotFoundException();

    return procesVerbalFileNote(file);
  }
}
