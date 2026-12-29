import { DateOnly } from '../../../../../utils/date-only';
import { FormationEnum } from '../../../../shared/formation.enum';
import { GradeEnum } from '../../../../shared/grade.enum';

import { AutoAffectationWorkload } from './auto-affectation-file-workload';

export class AutoAffectationNominationFile {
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
  }): AutoAffectationNominationFile {
    return new AutoAffectationNominationFile(
      props.id,
      props.number,
      props.currentJuridiction,
      props.targetedJuridiction,
      props.session.formation,
      props.targetedGrade,
      AutoAffectationWorkload.from({
        sessionDate: props.session.date,
        grade: props.targetedGrade,
      }),
      props.membreDeporteIds ?? new Set(),
      props.magistratExcludedMembreIds ?? new Set(),
    );
  }

  static group(
    iterable: Iterable<AutoAffectationNominationFile>,
  ): IteratorObject<AutoAffectationNominationFile[]> {
    const map = new Map<GradeEnum, AutoAffectationNominationFile[]>();
    for (const file of iterable) {
      const key = file.targetedGrade === 'G3' || file.targetedGrade === 'G3sup' ? 'G3' : file.targetedGrade;

      const list = map.get(key);
      if (list) list.push(file);
      else map.set(key, [file]);
    }

    map.forEach((list) => list.sort((a, b) => a.number - b.number));

    return map.values();
  }
}
