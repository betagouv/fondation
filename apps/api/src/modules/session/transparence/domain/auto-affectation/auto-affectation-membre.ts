import { Logger } from '@nestjs/common';

import { DateOnly } from '../../../../../utils/date-only';
import { FormationEnum } from '../../../../shared/formation.enum';
import { GradeEnum } from '../../../../shared/grade.enum';

import { AutoAffectationWorkload } from './auto-affectation-file-workload';
import { AutoAffectationNominationFile } from './auto-affectation-nomination-file';

export class AutoAffectationMembre {
  private constructor(
    readonly id: string,
    readonly formation: FormationEnum,
    readonly excludedJuridictions: Set<string> | null,
    private readonly pastWorkload: AutoAffectationWorkload,
  ) {}

  prepare(take: number) {
    let _take = take;
    return {
      get take() {
        return _take;
      },

      increaseTake() {
        _take += 1;
      },

      build: () => new AffectableMembre(_take, this.id, this.formation, this.excludedJuridictions),
    };
  }

  static from(props: {
    id: string;
    session: { date: DateOnly; formation: FormationEnum };
    affectationCountPerGrade: Map<GradeEnum, number>;
    excludedJuridictions: Set<string> | null;
  }): AutoAffectationMembre {
    const pastWorkload = Array.from(props.affectationCountPerGrade.entries()).reduce(
      (workload, [grade, count]) =>
        workload.add(
          AutoAffectationWorkload.fromMultiple({
            sessionDate: props.session.date,
            count,
            grade,
          }),
        ),
      AutoAffectationWorkload.zero(),
    );

    return new AutoAffectationMembre(
      props.id,
      props.session.formation,
      props.excludedJuridictions,
      pastWorkload,
    );
  }

  static fromLeastToMostWorkload(this: void, a: AutoAffectationMembre, b: AutoAffectationMembre): number {
    return a.pastWorkload.toNumber() - b.pastWorkload.toNumber();
  }
}

export class AffectableMembre {
  private readonly logger: Logger;
  private readonly files: AutoAffectationNominationFile[][] = [];

  constructor(
    readonly take: number,
    private readonly id: string,
    private readonly formation: FormationEnum,
    private readonly excludedJuridictions: Set<string> | null,
  ) {
    this.logger = new Logger(`${AffectableMembre.name}#${id}`);

    /* istanbul ignore next */
    if (process.env.NODE_ENV === 'test' || process.env.CI) {
      this.logger.localInstance.setLogLevels?.([]);
    }
  }

  exchangeLastAffectationWith(
    otherMembre: AffectableMembre,
    files: AutoAffectationNominationFile[],
  ): boolean {
    if (files.some((file) => !this.canReportOn(file))) return false;

    const lastFiles = this.files.pop();
    if (!lastFiles || lastFiles.length === 0) return false;
    if (lastFiles.some((file) => !otherMembre.canReportOn(file))) {
      this.files.push(lastFiles);
      return false;
    }

    this.logger.debug(`Un-Affecting ${lastFiles.length}`);

    otherMembre.affect(lastFiles);
    this.affect(files);

    return true;
  }

  canReportOn(candidate: AutoAffectationNominationFile | AutoAffectationNominationFile[]): boolean {
    if (Array.isArray(candidate)) {
      return candidate.every((c) => this.canReportOn(c));
    }

    return (
      candidate.formation === this.formation &&
      !candidate.membreDeporteIds.has(this.id) &&
      !candidate.magistratExcludedMembreIds.has(this.id) &&
      !this.excludedJuridictions?.has(candidate.targetedJuridiction!) &&
      !this.excludedJuridictions?.has(candidate.currentJuridiction!)
    );
  }

  affect(files: AutoAffectationNominationFile[]): void {
    this.logger.debug(`Affecting ${files.length} files`);

    this.files.push(files);
  }

  get affectations(): { nominationFileId: string; rapporteurIds: string[] }[] {
    return this.files.flatMap((chunk) =>
      chunk.map((f) => ({ nominationFileId: f.id, rapporteurIds: [this.id] })),
    );
  }
}
