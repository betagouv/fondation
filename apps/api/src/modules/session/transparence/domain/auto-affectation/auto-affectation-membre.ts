import { Logger } from '@nestjs/common';

import { DateOnly } from '../../../../../utils/date-only';
import { FormationEnum } from '../../../../shared/formation.enum';
import { GradeEnum } from '../../../../shared/grade.enum';

import { AutoAffectationProposition } from './auto-affectation-proposition';
import { AutoAffectationWorkload } from './auto-affectation-proposition-workload';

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
            count,
            grade,
            sessionDate: props.session.date,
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
  private readonly propositions: AutoAffectationProposition[][] = [];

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
    propositions: AutoAffectationProposition[],
  ): boolean {
    if (propositions.some((proposition) => !this.canReportOn(proposition))) return false;

    const lastPropositions = this.propositions.pop();
    if (!lastPropositions || lastPropositions.length === 0) return false;
    if (lastPropositions.some((proposition) => !otherMembre.canReportOn(proposition))) {
      this.propositions.push(lastPropositions);
      return false;
    }

    this.logger.debug(`Un-Affecting ${lastPropositions.length}`);

    otherMembre.affect(lastPropositions);
    this.affect(propositions);

    return true;
  }

  canReportOn(candidate: AutoAffectationProposition | AutoAffectationProposition[]): boolean {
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

  affect(propositions: AutoAffectationProposition[]): void {
    this.logger.debug(`Affecting ${propositions.length} files`);

    this.propositions.push(propositions);
  }

  get affectations(): { propositionId: string; rapporteurIds: string[] }[] {
    return this.propositions.flatMap((chunk) =>
      chunk.map((f) => ({ propositionId: f.id, rapporteurIds: [this.id] })),
    );
  }
}
