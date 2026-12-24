import { DateOnly } from '../../../../utils/date-only';
import { Id } from '../../../../utils/id';
import { FormationEnum } from '../../../shared/formation.enum';

export class OfficialReportOrdreDuJour {
  private constructor(
    readonly id: string,
    readonly date: DateOnly,
    readonly formation: FormationEnum,
    readonly session: { date: DateOnly; id: string },
  ) {}

  static from(props: {
    ignoreOfficialReportId: Id<'OfficialReportId'>;
    ordreDuJour: {
      date: DateOnly;
      formation: FormationEnum;
      id: string;
      officialReportId: string | null;
      session: { date: DateOnly; id: string };
    };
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
