import { DateOnly } from '../../../../utils/date-only';
import { Id } from '../../../../utils/id';
import { FormationEnum } from '../../../shared/formation.enum';

export class OfficialReportOrdreDuJour {
  private constructor(
    readonly id: string,
    readonly date: DateOnly,
    readonly formation: FormationEnum,
    readonly session: { id: string; date: DateOnly },
  ) {}

  static from(props: {
    ordreDuJour: {
      id: string;
      formation: FormationEnum;
      date: DateOnly;
      officialReportId: string | null;
      session: { id: string; date: DateOnly };
    };
    ignoreOfficialReportId: Id<'OfficialReportId'>;
  }): OfficialReportOrdreDuJour {
    if (
      props.ordreDuJour.officialReportId !== null &&
      props.ordreDuJour.officialReportId !== props.ignoreOfficialReportId
    ) {
      throw new OfficialReportOrdreDuJourAlreadyReported(props.ordreDuJour.id);
    }

    return new OfficialReportOrdreDuJour(
      props.ordreDuJour.id,
      props.ordreDuJour.date,
      props.ordreDuJour.formation,
      props.ordreDuJour.session,
    );
  }
}

export class OfficialReportOrdreDuJourAlreadyReported extends Error {
  constructor(readonly ordreDuJourId: string) {
    super();
  }
}
