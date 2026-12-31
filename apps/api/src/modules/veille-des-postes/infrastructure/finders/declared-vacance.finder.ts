import { Injectable } from '@nestjs/common';

import { findDeclaredVacancesRawQuery } from '../../../../generated/prisma/sql';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { isRemovedJuridiction } from '../../../shared/juridiction';
import type { DeclaredVacance } from '../../domain/vacance-poste';
import { JURIDICTION_HEADS, watchedPosteOf } from '../../domain/watched-poste';

/** the declared vacances with what LOLFI says today of their poste and juridiction: the domain tells which lapsed */
@Injectable()
export class DeclaredVacanceFinder {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  all(): Promise<DeclaredVacance[]> {
    return this.find({ magistratId: null, posteId: null });
  }

  async byMagistrat(magistrat: { magistratId: string; posteId: number }): Promise<DeclaredVacance | null> {
    const [vacance] = await this.find(magistrat);
    return vacance ?? null;
  }

  private async find(query: {
    magistratId: string | null;
    posteId: number | null;
  }): Promise<DeclaredVacance[]> {
    const vacances = await this.db.tx.$queryRawTyped(
      findDeclaredVacancesRawQuery(
        JURIDICTION_HEADS.map(({ juridictionTypeId }) => juridictionTypeId),
        JURIDICTION_HEADS.map(({ fonctionId }) => fonctionId),
        query.magistratId,
        query.posteId,
      ),
    );

    const now = this.clock.now();
    return vacances.map((vacance) => ({
      activeHeadIds: vacance.activeHeadIds ?? [],
      juridictionId: vacance.juridictionId,
      magistratId: vacance.magistratId,
      posteId: vacance.posteId,
      startDate: DateOnly.fromUtcDate(vacance.startDate),
      watched: isRemovedJuridiction(vacance.juridictionRemovalDate, now)
        ? null
        : watchedPosteOf({
            fonctionId: vacance.fonctionId,
            gradeId: vacance.gradeId,
            juridictionId: vacance.juridictionId,
            juridictionTypeId: vacance.juridictionTypeId,
          }),
    }));
  }
}
