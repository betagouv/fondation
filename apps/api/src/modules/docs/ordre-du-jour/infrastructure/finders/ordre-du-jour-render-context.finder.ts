import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { DateOnly } from '../../../../../utils/date-only';
import { writerOf } from '../../../../../utils/user.util';
import { Db } from '../../../../framework/database';
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { prismaGenderEnumToGenderEnum } from '../../../../shared/mappers/gender-enum.mapper';
import { USER_TITLES } from '../../../../shared/user-title.enum';
import { parseNamedMembers } from '../../../shared/infrastructure/named-members';
import type { OrdreDuJourRenderContext } from '../services/renderers/ordre-du-jour.renderer';

import { OrdreDuJourVersionFinder } from './ordre-du-jour-version.finder';

@Injectable()
export class OrdreDuJourRenderContextFinder {
  constructor(
    private readonly db: Db,
    private readonly ordreDuJourVersionFinder: OrdreDuJourVersionFinder,
  ) {}

  @Transactional()
  async find(query: { ordreDuJourId: string }): Promise<OrdreDuJourRenderContext> {
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: query.ordreDuJourId });

    const ordreDuJour = await this.db.tx.ordreDuJourVersion.findUnique({
      where: { id: versionId },
      select: {
        date: true,
        ordreDuJour: { select: { formation: true } },
        sessionMeetingDate: true,
        chairmanFirstName: true,
        chairmanLastName: true,
        chairmanGender: true,
        chairmanTitle: true,
        nominationFiles: {
          orderBy: { number: 'asc' },
          select: {
            id: true,
            nominationFileId: true,
            grade: true,
            name: true,
            number: true,
            position: true,
            reporters: true,
            targetedGrade: true,
            targetedPosition: true,
            htmlEdited: true,
            htmlOutdated: true,
            htmlEditedAt: true,
            editor: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      } satisfies Prisma.OrdreDuJourVersionSelect,
    });

    if (!ordreDuJour) throw new NotFoundException();

    const userDefinedFiles = new Map(
      ordreDuJour.nominationFiles
        .filter((f): f is typeof f & { htmlEdited: string } => Boolean(f.htmlEdited?.trim()))
        .map(
          (f) =>
            [
              f.id,
              {
                html: f.htmlEdited,
                isOutdated: f.htmlOutdated,
                editedAt: f.htmlEditedAt,
                editedBy: writerOf(f.editor),
              },
            ] as const,
        ),
    );

    return {
      date: DateOnly.fromUtcDate(ordreDuJour.date),
      formation: prismaFormationEnumToFormationEnum(ordreDuJour.ordreDuJour.formation),
      sessionMeetingDate: DateOnly.fromUtcDate(ordreDuJour.sessionMeetingDate),
      chairman: {
        firstName: ordreDuJour.chairmanFirstName,
        lastName: ordreDuJour.chairmanLastName,
        title: z.enum(USER_TITLES).nullable().catch(null).parse(ordreDuJour.chairmanTitle),
        gender: prismaGenderEnumToGenderEnum(ordreDuJour.chairmanGender),
      },
      nominationFiles: ordreDuJour.nominationFiles.map((f) => ({
        id: f.id,
        nominationFileId: f.nominationFileId,
        number: f.number,
        name: f.name,
        currentGrade: f.grade,
        currentPosition: f.position,
        targetedPosition: f.targetedPosition,
        targetedGrade: f.targetedGrade,
        reporters: parseNamedMembers(f.reporters).map(({ name }) => name),
      })),
      userDefinedBlocks: { files: userDefinedFiles },
    };
  }
}
