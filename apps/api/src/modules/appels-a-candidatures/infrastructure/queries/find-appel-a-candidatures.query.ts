import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { appelACandidaturesHeadingOf, appelACandidaturesTitleOf } from '../../domain/appel-a-candidatures';
import {
  APPEL_A_CANDIDATURES_SIGNATORIES,
  signatoriesOf,
  signatoryChoicesOf,
} from '../../domain/appel-a-candidatures-document';
import { appelACandidaturesPeriodOf, periodOf } from '../../domain/appel-a-candidatures-period';
import { activeCandidatureCountsBy } from '../../domain/listed-candidature';
import { appelACandidaturesPeriodSchema, appelACandidaturesSchema } from '../appel-a-candidatures.dto';

import {
  APPEL_SELECT,
  CHANGE_SELECT,
  COUNTED_CANDIDATURE_SELECT,
  appelDtoOf,
  appelOf,
} from './appel-a-candidatures-item';

@Injectable()
export class FindAppelACandidaturesQuery {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  @Transactional()
  async handle(query: { actor: { isAdmin: boolean }; id: string }): Promise<FoundAppelACandidaturesDto> {
    const row = await this.db.tx.appelACandidatures.findUnique({
      select: APPEL_SELECT satisfies Prisma.AppelACandidaturesSelect,
      where: { id: query.id },
    });
    if (!row) throw new NotFoundException();

    const changes = await this.db.tx.appelACandidaturesChange.findMany({
      orderBy: [{ at: 'desc' }, { id: 'asc' }],
      select: CHANGE_SELECT satisfies Prisma.AppelACandidaturesChangeSelect,
      where: { appelId: query.id },
    });
    const edited = await this.db.tx.appelACandidaturesDocument.count({
      where: { appelId: query.id, html: { not: null } },
    });
    const appel = appelOf(row);
    const signatories = signatoriesOf(appel.type);
    const holders =
      signatories.length === 0
        ? []
        : await this.db.tx.user.findMany({
            select: {
              firstName: true,
              fonctionAuCsm: true,
              gender: true,
              lastName: true,
            } satisfies Prisma.UserSelect,
            where: { fonctionAuCsm: { in: [...signatories] } },
          });
    const today = DateOnly.fromInstantInParis(this.clock.now());
    const activeCandidatureCounts = activeCandidatureCountsBy(
      await this.db.tx.candidature.findMany({
        select: COUNTED_CANDIDATURE_SELECT satisfies Prisma.CandidatureSelect,
        where: { appelId: query.id },
      }),
      ({ appelId }) => appelId,
      today,
    );
    return {
      appel: appelDtoOf({
        activeCandidatureCount: activeCandidatureCounts.get(query.id) ?? 0,
        actor: query.actor,
        appel,
        changes,
        isDocumentEdited: edited > 0,
        today,
      }),
      candidatureCount: row._count.candidatures,
      heading: appelACandidaturesHeadingOf(appel.type),
      period: appelACandidaturesPeriodOf(periodOf(appel, today)),
      signatories: signatoryChoicesOf(appel.type, holders),
      title: appelACandidaturesTitleOf(appel),
    };
  }
}

export class FoundAppelACandidaturesDto extends createZodDto(
  z.object({
    /** withdrawn and closed candidatures included */
    appel: appelACandidaturesSchema,
    candidatureCount: z.number().int(),
    heading: z.string(),
    /** in progress until the day after its deadline */
    period: appelACandidaturesPeriodSchema,
    /** who may sign its document with the president first: only an appel of the Cour de cassation offers a choice */
    signatories: z.array(z.object({ id: z.enum(APPEL_A_CANDIDATURES_SIGNATORIES), label: z.string() })),
    /** the fonctions the appel targets */
    title: z.string(),
  }),
) {}
