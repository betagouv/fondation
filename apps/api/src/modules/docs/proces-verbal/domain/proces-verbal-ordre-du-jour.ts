import { DateOnly } from '../../../../utils/date-only';
import { Id } from '../../../../utils/id';
import { FormationEnum } from '../../../shared/formation.enum';

export class ProcesVerbalOrdreDuJour {
  private constructor(
    readonly id: string,
    readonly date: DateOnly,
    readonly formation: FormationEnum,
    readonly session: { date: DateOnly; id: string },
  ) {}

  static from(props: {
    ignoreProcesVerbalId: Id<'ProcesVerbalId'>;
    ordreDuJour: {
      date: DateOnly;
      formation: FormationEnum;
      id: string;
      procesVerbalId: string | null;
      session: { date: DateOnly; id: string };
    };
  }): ProcesVerbalOrdreDuJour {
    if (
      props.ordreDuJour.procesVerbalId !== null &&
      props.ordreDuJour.procesVerbalId !== props.ignoreProcesVerbalId
    ) {
      throw new ProcesVerbalOrdreDuJourAlreadyReported(props.ordreDuJour.id);
    }

    return new ProcesVerbalOrdreDuJour(
      props.ordreDuJour.id,
      props.ordreDuJour.date,
      props.ordreDuJour.formation,
      props.ordreDuJour.session,
    );
  }
}

export class ProcesVerbalOrdreDuJourAlreadyReported extends Error {
  constructor(readonly ordreDuJourId: string) {
    super();
  }
}
