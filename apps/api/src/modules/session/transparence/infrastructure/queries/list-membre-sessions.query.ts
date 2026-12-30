import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { listMembreGardeDesSceauxSessions } from '../../../../../generated/prisma/sql';
import { DateOnly, dateOnlyJsonSchema } from '../../../../../utils/date-only';
import { Db } from '../../../../framework/database';
import { RapportService } from '../../../../rapport/rapport.service';
import { FormationEnum } from '../../../../shared/formation.enum';
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { noRapportStates, type RapportStateCounts } from '../../../../shared/rapport-state.enum';
import { roleToFormation, type RoleEnum } from '../../../../shared/role.enum';
import type { TypeDeSaisineEnum } from '../../../../shared/type-de-saisine.enum';

@Injectable()
export class ListMembreSessionsQuery {
  constructor(
    private readonly db: Db,
    @Inject(forwardRef(() => RapportService))
    private readonly rapports: RapportService,
  ) {}

  @Transactional()
  async handle(query: {
    typeDeSaisine: TypeDeSaisineEnum;
    user: { id: string; role: RoleEnum };
  }): Promise<ListedMembreSessionsDto> {
    const userFormationRestriction = roleToFormation(query.user.role) ?? null;
    const sessions = await this.db.tx.$queryRawTyped(
      listMembreGardeDesSceauxSessions(query.user.id, userFormationRestriction),
    );
    const rapportCounts = await this.rapports.internalCountMembreRapportStates({
      rapporteurId: query.user.id,
      sessionIds: sessions.map(({ id }) => id),
    });

    const items = sessions.map((session) => ({
      assignedPropositionCount: Number(session.assignedPropositionCount ?? 0),
      date: DateOnly.fromUtcDate(session.date).toJson(),
      formation: prismaFormationEnumToFormationEnum(session.formation),
      id: session.id,
      isAffected: (session.rapporteurIds ?? []).length > 0,
      name: session.name,
      propositionCount: Number(session.propositionCount ?? 0),
      rapportCounts: rapportCounts.get(session.id) ?? noRapportStates(),
    }));

    return { items };
  }
}

export class ListedMembreSessionsDto extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        assignedPropositionCount: z.number(),
        date: dateOnlyJsonSchema,
        formation: z.enum(FormationEnum),
        id: z.string(),
        isAffected: z.boolean(),
        name: z.string(),
        propositionCount: z.number(),
        rapportCounts: z.object({
          IN_PROGRESS: z.number(),
          NEW: z.number(),
          READY_TO_SUPPORT: z.number(),
          SUPPORTED: z.number(),
        }) satisfies z.ZodType<RapportStateCounts>,
      }),
    ),
  }),
) {}
