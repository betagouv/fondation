import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { findMemberCurrentYearWorkloadRawQuery } from '../../../../../generated/prisma/sql';
import { DateOnly } from '../../../../../utils/date-only';
import { isDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';
import { MembersService } from '../../../../members';
import { FormationEnum } from '../../../../shared/formation.enum';
import { GradeEnum } from '../../../../shared/grade.enum';
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { isGrade } from '../../../../shared/mappers/grade.mapper';
import {
  AutoAffectationMember,
  AutoAffectationNominationFile,
  AutoAffectations,
} from '../../domain/auto-affectation';

import { MagistratExcludedMembersFinder } from './magistrat-excluded-members.finder';
import { MembresDeportesFinder } from './membres-deportes.finder';
import { NominationFileJuridictionsFinder } from './nomination-file-juridictions.finder';
import { UnaffectedFilesFinder } from './unaffected-files.finder';

@Injectable()
export class AutoAffectationsFinder {
  readonly logger = new Logger(AutoAffectationsFinder.name);

  constructor(
    private readonly db: Db,
    private readonly membersService: MembersService,
    private readonly unaffectedFilesFinder: UnaffectedFilesFinder,
    private readonly juridictionsFinder: NominationFileJuridictionsFinder,
    private readonly membresDeportesFinder: MembresDeportesFinder,
    private readonly magistratExcludedMembersFinder: MagistratExcludedMembersFinder,
  ) {}

  @Transactional()
  async find(predicate: {
    sessionId: string;
    nominationFileIds: readonly string[] | undefined;
    excludedMemberIds: readonly string[] | undefined;
  }): Promise<AutoAffectations> {
    const session = await this.db.tx.session.findUnique({
      where: { id: predicate.sessionId, deletedAt: null },
      select: {
        date: true,
        formation: true,
      } satisfies Prisma.SessionSelect,
    });

    if (!session) throw new NotFoundException();

    const nominationFiles = await this.unaffectedFilesFinder.find({
      sessionId: predicate.sessionId,
      nominationFileIds: predicate.nominationFileIds,
    });

    const date = DateOnly.fromUtcDate(session.date);
    const formation = prismaFormationEnumToFormationEnum(session.formation);
    const members = await this.findMembers({
      date,
      formation,
      sessionId: predicate.sessionId,
      excludedMemberIds: predicate.excludedMemberIds,
    });

    const nominationFileIds = nominationFiles.items.map(({ id }) => id);
    const juridictions = await this.juridictionsFinder.find({ nominationFileIds });
    const membreDeporteIds = await this.membresDeportesFinder.findIds({
      nominationFileIds: new Set(nominationFileIds),
    });
    const magistratExcludedMemberIds = await this.magistratExcludedMembersFinder.findIds({
      nominationFileIds: new Set(nominationFileIds),
    });

    const files = this.toAutoAffectationNominationFiles(
      nominationFiles.items.map((file) => {
        const { current = null, targeted = null } = juridictions.get(file.id) ?? {};
        return {
          ...file,
          currentJuridiction: current?.id ?? null,
          magistratExcludedMemberIds: magistratExcludedMemberIds.get(file.id) ?? new Set(),
          membreDeporteIds: membreDeporteIds.get(file.id) ?? new Set(),
          targetedJuridiction: targeted?.id ?? null,
        };
      }),
      { date, formation },
    );

    return AutoAffectations.from({
      files,
      members,
    });
  }

  private toAutoAffectationNominationFiles(
    nominationFiles: readonly {
      id: string;
      targetedGrade: string | null;
      currentJuridiction: string | null;
      magistratExcludedMemberIds: ReadonlySet<string>;
      membreDeporteIds: ReadonlySet<string>;
      targetedJuridiction: string | null;
      number: number | null;
    }[],
    session: { formation: FormationEnum; date: DateOnly },
  ): AutoAffectationNominationFile[] {
    return nominationFiles
      .map(
        ({
          currentJuridiction,
          id,
          magistratExcludedMemberIds,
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

          return AutoAffectationNominationFile.from({
            currentJuridiction,
            id,
            magistratExcludedMemberIds,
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

  private async findMembers(session: {
    date: DateOnly;
    sessionId: string;
    formation: FormationEnum;
    excludedMemberIds: readonly string[] | undefined;
  }): Promise<AutoAffectationMember[]> {
    let memberIds = await this.membersService.findMembers({
      ids: undefined,
      formation: session.formation,
    });

    if (session.excludedMemberIds?.length) {
      const excluded = new Set(session.excludedMemberIds);
      memberIds = memberIds.filter((id) => !excluded.has(id));
    }

    if (memberIds.length === 0) return [];

    const [membersExcludedJuridictions, memberYearlyWorkload] = [
      await this.membersService.internalFindExcludedJuridictions({ memberIds }),

      await this.db.tx.$queryRawTyped(findMemberCurrentYearWorkloadRawQuery(memberIds, session.formation)),
    ];

    const affectationCountByMemberIdAndGrade = memberYearlyWorkload.reduce(
      (map, { targetedGrade, workload, reporterId }) => {
        if (!isGrade(targetedGrade)) return map;

        const byGrade = map.get(reporterId) ?? new Map();
        byGrade.set(targetedGrade, Number(workload));

        map.set(reporterId, byGrade);
        return map;
      },
      new Map<string, Map<GradeEnum, number>>(),
    );

    return memberIds.map((id) => {
      const excludedJuridictions = membersExcludedJuridictions.get(id) ?? new Set<string>();
      const affectationCountPerGrade =
        affectationCountByMemberIdAndGrade.get(id) ?? new Map<GradeEnum, number>();

      return AutoAffectationMember.from({
        id,
        session,
        excludedJuridictions,
        affectationCountPerGrade,
      });
    });
  }
}
