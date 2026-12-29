import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { DateOnly } from '../../../../../utils/date-only';
import { writerOf } from '../../../../../utils/user.util';
import { Db } from '../../../../framework/database';
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { prismaGenderEnumToGenderEnum } from '../../../../shared/mappers/gender-enum.mapper';
import { USER_FONCTIONS_AU_CSM } from '../../../../shared/user-fonction-au-csm.enum';
import { parseNamedMembres } from '../../../shared/infrastructure/named-membres';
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
      select: {
        date: true,
        nominationFiles: {
          orderBy: { number: 'asc' },
          select: {
            editor: { select: { firstName: true, id: true, lastName: true } },
            grade: true,
            htmlEdited: true,
            htmlEditedAt: true,
            htmlOutdated: true,
            id: true,
            name: true,
            nominationFileId: true,
            number: true,
            position: true,
            rapporteurs: true,
            targetedGrade: true,
            targetedPosition: true,
          },
        },
        ordreDuJour: { select: { formation: true } },
        presidentDeSeanceFirstName: true,
        presidentDeSeanceFonctionAuCsm: true,
        presidentDeSeanceGender: true,
        presidentDeSeanceLastName: true,
        sessionMeetingDate: true,
      } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { id: versionId },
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
                editedAt: f.htmlEditedAt,
                editedBy: writerOf(f.editor),
                html: f.htmlEdited,
                isOutdated: f.htmlOutdated,
              },
            ] as const,
        ),
    );

    return {
      date: DateOnly.fromUtcDate(ordreDuJour.date),
      formation: prismaFormationEnumToFormationEnum(ordreDuJour.ordreDuJour.formation),
      nominationFiles: ordreDuJour.nominationFiles.map((f) => ({
        currentGrade: f.grade,
        currentPosition: f.position,
        id: f.id,
        name: f.name,
        nominationFileId: f.nominationFileId,
        number: f.number,
        rapporteurs: parseNamedMembres(f.rapporteurs).map(({ name }) => name),
        targetedGrade: f.targetedGrade,
        targetedPosition: f.targetedPosition,
      })),
      presidentDeSeance: {
        firstName: ordreDuJour.presidentDeSeanceFirstName,
        fonctionAuCsm: z
          .enum(USER_FONCTIONS_AU_CSM)
          .nullable()
          .catch(null)
          .parse(ordreDuJour.presidentDeSeanceFonctionAuCsm),
        gender: prismaGenderEnumToGenderEnum(ordreDuJour.presidentDeSeanceGender),
        lastName: ordreDuJour.presidentDeSeanceLastName,
      },
      sessionMeetingDate: DateOnly.fromUtcDate(ordreDuJour.sessionMeetingDate),
      userDefinedBlocks: { files: userDefinedFiles },
    };
  }
}
