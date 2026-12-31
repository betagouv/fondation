import { DateOnly } from '../../../../../utils/date-only';
import { FormationEnum } from '../../../../shared/formation.enum';
import { GradeEnum } from '../../../../shared/grade.enum';

import { AutoAffectationWorkload } from './auto-affectation-proposition-workload';

export class AutoAffectationProposition {
  constructor(
    readonly id: string,
    readonly number: number,
    readonly currentJuridiction: string | null,
    readonly targetedJuridiction: string | null,
    readonly formation: FormationEnum,
    readonly targetedGrade: GradeEnum,
    readonly workload: AutoAffectationWorkload,
    readonly membreDeporteIds: ReadonlySet<string>,
    readonly magistratExcludedMembreIds: ReadonlySet<string>,
  ) {}

  static from(props: {
    id: string;
    number: number;
    currentJuridiction: string | null;
    targetedJuridiction: string | null;
    targetedGrade: GradeEnum;
    membreDeporteIds?: ReadonlySet<string>;
    magistratExcludedMembreIds?: ReadonlySet<string>;
    session: { formation: FormationEnum; date: DateOnly };
  }): AutoAffectationProposition {
    return new AutoAffectationProposition(
      props.id,
      props.number,
      props.currentJuridiction,
      props.targetedJuridiction,
      props.session.formation,
      props.targetedGrade,
      AutoAffectationWorkload.from({
        grade: props.targetedGrade,
        sessionDate: props.session.date,
      }),
      props.membreDeporteIds ?? new Set(),
      props.magistratExcludedMembreIds ?? new Set(),
    );
  }

  static group(iterable: Iterable<AutoAffectationProposition>): IteratorObject<AutoAffectationProposition[]> {
    const map = new Map<GradeEnum, AutoAffectationProposition[]>();
    for (const proposition of iterable) {
      const key =
        proposition.targetedGrade === 'G3' || proposition.targetedGrade === 'G3sup'
          ? 'G3'
          : proposition.targetedGrade;

      const list = map.get(key);
      if (list) list.push(proposition);
      else map.set(key, [proposition]);
    }

    map.forEach((list) => list.sort((a, b) => a.number - b.number));

    return map.values();
  }
}
