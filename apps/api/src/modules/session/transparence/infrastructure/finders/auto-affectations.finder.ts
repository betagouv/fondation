import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { findMembreCurrentYearWorkloadRawQuery } from '../../../../../generated/prisma/sql';
import { DateOnly } from '../../../../../utils/date-only';
import { isDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';
import { MembresService } from '../../../../membres';
import { FormationEnum } from '../../../../shared/formation.enum';
import { GradeEnum } from '../../../../shared/grade.enum';
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { isGrade } from '../../../../shared/mappers/grade.mapper';
import {
  AutoAffectationMembre,
  AutoAffectationProposition,
  AutoAffectations,
} from '../../domain/auto-affectation';

import { MagistratExcludedMembresFinder } from './magistrat-excluded-membres.finder';
import { MembresDeportesFinder } from './membres-deportes.finder';
import { PropositionJuridictionsFinder } from './proposition-juridictions.finder';
import { UnaffectedPropositionsFinder } from './unaffected-propositions.finder';

@Injectable()
export class AutoAffectationsFinder {
  readonly logger = new Logger(AutoAffectationsFinder.name);

  constructor(
    private readonly db: Db,
    private readonly membresService: MembresService,
    private readonly unaffectedPropositionsFinder: UnaffectedPropositionsFinder,
    private readonly juridictionsFinder: PropositionJuridictionsFinder,
    private readonly membresDeportesFinder: MembresDeportesFinder,
    private readonly magistratExcludedMembresFinder: MagistratExcludedMembresFinder,
  ) {}

  @Transactional()
  async find(predicate: {
    sessionId: string;
    propositionIds: readonly string[] | undefined;
    excludedMembreIds: readonly string[] | undefined;
  }): Promise<AutoAffectations> {
    const session = await this.db.tx.session.findUnique({
      where: { id: predicate.sessionId, deletedAt: null },
      select: {
        date: true,
        formation: true,
      } satisfies Prisma.SessionSelect,
    });

    if (!session) throw new NotFoundException();

    const unaffected = await this.unaffectedPropositionsFinder.find({
      sessionId: predicate.sessionId,
      propositionIds: predicate.propositionIds,
    });

    const date = DateOnly.fromUtcDate(session.date);
    const formation = prismaFormationEnumToFormationEnum(session.formation);
    const membres = await this.findMembres({
      date,
      formation,
      sessionId: predicate.sessionId,
      excludedMembreIds: predicate.excludedMembreIds,
    });

    const propositionIds = unaffected.items.map(({ id }) => id);
    const juridictions = await this.juridictionsFinder.find({ propositionIds });
    const membreDeporteIds = await this.membresDeportesFinder.findIds({
      propositionIds: new Set(propositionIds),
    });
    const magistratExcludedMembreIds = await this.magistratExcludedMembresFinder.findIds({
      propositionIds: new Set(propositionIds),
    });

    const propositions = this.toAutoAffectationPropositions(
      unaffected.items.map((proposition) => {
        const { current = null, targeted = null } = juridictions.get(proposition.id) ?? {};
        return {
          ...proposition,
          currentJuridiction: current?.id ?? null,
          magistratExcludedMembreIds: magistratExcludedMembreIds.get(proposition.id) ?? new Set(),
          membreDeporteIds: membreDeporteIds.get(proposition.id) ?? new Set(),
          targetedJuridiction: targeted?.id ?? null,
        };
      }),
      { date, formation },
    );

    return AutoAffectations.from({
      membres,
      propositions,
    });
  }

  private toAutoAffectationPropositions(
    propositions: readonly {
      id: string;
      targetedGrade: string | null;
      currentJuridiction: string | null;
      magistratExcludedMembreIds: ReadonlySet<string>;
      membreDeporteIds: ReadonlySet<string>;
      targetedJuridiction: string | null;
      number: number | null;
    }[],
    session: { formation: FormationEnum; date: DateOnly },
  ): AutoAffectationProposition[] {
    return propositions
      .map(
        ({
          currentJuridiction,
          id,
          magistratExcludedMembreIds,
          membreDeporteIds,
          number,
          targetedGrade,
          targetedJuridiction,
        }) => {
          if (
            !isDefined(number) ||
            !isGrade(targetedGrade) ||
            (!currentJuridiction && !targetedJuridiction)
          ) {
            return null;
          }

          return AutoAffectationProposition.from({
            currentJuridiction,
            id,
            magistratExcludedMembreIds,
            membreDeporteIds,
            number,
            session,
            targetedGrade,
            targetedJuridiction,
          });
        },
      )
      .filter(isDefined);
  }

  private async findMembres(session: {
    date: DateOnly;
    sessionId: string;
    formation: FormationEnum;
    excludedMembreIds: readonly string[] | undefined;
  }): Promise<AutoAffectationMembre[]> {
    let membreIds = await this.membresService.findMembres({
      ids: undefined,
      formation: session.formation,
    });

    if (session.excludedMembreIds?.length) {
      const excluded = new Set(session.excludedMembreIds);
      membreIds = membreIds.filter((id) => !excluded.has(id));
    }

    if (membreIds.length === 0) return [];

    const [membresExcludedJuridictions, membreYearlyWorkload] = [
      await this.membresService.internalFindExcludedJuridictions({ membreIds }),

      await this.db.tx.$queryRawTyped(findMembreCurrentYearWorkloadRawQuery(membreIds, session.formation)),
    ];

    const affectationCountByMembreIdAndGrade = membreYearlyWorkload.reduce(
      (map, { targetedGrade, workload, rapporteurId }) => {
        if (!isGrade(targetedGrade)) return map;

        const byGrade = map.get(rapporteurId) ?? new Map();
        byGrade.set(targetedGrade, Number(workload));

        map.set(rapporteurId, byGrade);
        return map;
      },
      new Map<string, Map<GradeEnum, number>>(),
    );

    return membreIds.map((id) => {
      const excludedJuridictions = membresExcludedJuridictions.get(id) ?? new Set<string>();
      const affectationCountPerGrade =
        affectationCountByMembreIdAndGrade.get(id) ?? new Map<GradeEnum, number>();

      return AutoAffectationMembre.from({
        id,
        session,
        excludedJuridictions,
        affectationCountPerGrade,
      });
    });
  }
}
