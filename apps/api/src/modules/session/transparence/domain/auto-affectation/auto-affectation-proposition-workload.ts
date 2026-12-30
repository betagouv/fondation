import { Logger } from '@nestjs/common';

import { assertNever } from '../../../../../utils/assert-never';
import { DateOnly } from '../../../../../utils/date-only';
import { GradeEnum } from '../../../../shared/grade.enum';

import { AutoAffectations } from './auto-affectations';

export class AutoAffectationWorkload {
  private constructor(private readonly value: number) {}

  toNumber(): number {
    return this.value;
  }

  add({ value }: AutoAffectationWorkload): AutoAffectationWorkload {
    return new AutoAffectationWorkload(this.value + value);
  }

  sub({ value }: AutoAffectationWorkload): AutoAffectationWorkload {
    return new AutoAffectationWorkload(this.value - value);
  }

  static zero(): AutoAffectationWorkload {
    return new AutoAffectationWorkload(0);
  }

  static fromMultiple(props: {
    sessionDate: DateOnly;
    grade: GradeEnum;
    count: number;
  }): AutoAffectationWorkload {
    return new AutoAffectationWorkload(this.from(props).value * props.count);
  }

  static from(props: { sessionDate: DateOnly; grade: GradeEnum }): AutoAffectationWorkload {
    return new AutoAffectationWorkload(this.compute(props));
  }

  private static compute(proposition: { sessionDate: DateOnly; grade: GradeEnum }): number {
    const logger = new Logger(AutoAffectations.name);

    /* istanbul ignore next */
    if (process.env.NODE_ENV === 'test' || process.env.CI) {
      logger.localInstance.setLogLevels?.([]);
    }

    if (this.isDeprecatedGrading(proposition)) {
      return this.getDeprecatedGrading(proposition);
    }

    switch (proposition.grade) {
      case 'G1':
        return 1;
      case 'G2':
        return 2;

      case 'G3':
      case 'G3sup':
        return 3;

      case 'I': {
        logger.warn(`Received grade ${proposition.grade} for nomination session newer than 2025-12-01`);
        return 2;
      }

      case 'II': {
        logger.warn(`Received grade ${proposition.grade} for nomination session newer than 2025-12-01`);
        return 1;
      }

      case 'HH': {
        logger.warn(`Received grade ${proposition.grade} for nomination session newer than 2025-12-01`);
        return 3;
      }

      case 'MH':
        return 1;

      default:
        return assertNever(proposition.grade);
    }
  }

  private static isDeprecatedGrading(proposition: { sessionDate: DateOnly }): boolean {
    return proposition.sessionDate.toDate().getTime() < Date.UTC(2025, 11, 1);
  }

  private static getDeprecatedGrading(proposition: { grade: GradeEnum }): number {
    const logger = new Logger(AutoAffectations.name);

    /* istanbul ignore next */
    if (process.env.NODE_ENV === 'test' || process.env.CI) {
      logger.localInstance.setLogLevels?.([]);
    }

    switch (proposition.grade) {
      case 'II':
        return 1;
      case 'I':
        return 2;
      case 'HH':
        return 3;

      case 'G1': {
        logger.warn(`Received grade ${proposition.grade} for nomination session older than 2025-12-01`);
        return 1;
      }
      case 'G2': {
        logger.warn(`Received grade ${proposition.grade} for nomination session older than 2025-12-01`);
        return 2;
      }
      case 'G3':
      case 'G3sup': {
        logger.warn(`Received grade ${proposition.grade} for nomination session older than 2025-12-01`);
        return 3;
      }

      case 'MH':
        return 1;

      default:
        return assertNever(proposition.grade);
    }
  }
}
