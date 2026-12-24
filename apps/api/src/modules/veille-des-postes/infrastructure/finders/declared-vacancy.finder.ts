import { Injectable } from '@nestjs/common';

import { findDeclaredVacanciesRawQuery } from '../../../../generated/prisma/sql';
import { DateOnly } from '../../../../utils/date-only';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { isRemovedCourt } from '../../../shared/court';
import type { DeclaredVacancy } from '../../domain/position-vacancy';
import { COURT_HEADS, watchedPositionOf } from '../../domain/watched-position';

/** the declared vacancies with what LOLFI says today of their position and court: the domain tells which lapsed */
@Injectable()
export class DeclaredVacancyFinder {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  all(): Promise<DeclaredVacancy[]> {
    return this.find({ magistratId: null, positionId: null });
  }

  async byHolder(holder: { magistratId: string; positionId: number }): Promise<DeclaredVacancy | null> {
    const [vacancy] = await this.find(holder);
    return vacancy ?? null;
  }

  private async find(query: {
    magistratId: string | null;
    positionId: number | null;
  }): Promise<DeclaredVacancy[]> {
    const vacancies = await this.db.tx.$queryRawTyped(
      findDeclaredVacanciesRawQuery(
        COURT_HEADS.map(({ jurisdictionTypeId }) => jurisdictionTypeId),
        COURT_HEADS.map(({ functionId }) => functionId),
        query.magistratId,
        query.positionId,
      ),
    );

    const now = this.clock.now();
    return vacancies.map((vacancy) => ({
      activeHeadIds: vacancy.activeHeadIds ?? [],
      courtId: vacancy.courtId,
      magistratId: vacancy.magistratId,
      positionId: vacancy.positionId,
      startDate: DateOnly.fromUtcDate(vacancy.startDate),
      watched: isRemovedCourt(vacancy.courtRemovalDate, now)
        ? null
        : watchedPositionOf({
            courtTypeId: vacancy.courtTypeId,
            functionId: vacancy.functionId,
            gradeId: vacancy.gradeId,
            jurisdictionId: vacancy.courtId,
          }),
    }));
  }
}
