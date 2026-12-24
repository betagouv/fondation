import { assertIsDefined } from '../../../../../utils/is-defined';
import type { OfficialReportMembersList } from '../official-report-member-list';
import type { OfficialReportOrdreDuJour } from '../official-report-ordre-du-jour';
import type { OfficialReportPresidentDeSeance } from '../official-report-president-de-seance';
import type { OfficialReportSecretaireDeSeance } from '../official-report-secretaire-de-seance';
import type { OfficialReportSessionMeeting } from '../official-report-session-meeting';
import type { OfficialReportSnapshotDiff, UpdateOfficialReportCommand } from '../official-report-types';

import type {
  PlainOfficialReportSnapshot,
  PlainOfficialReportSnapshotManuallyEditedParts,
} from './official-report-snapshot';

export class OfficialReportSnapshotMeta {
  get justiceDepartmentContactId(): bigint {
    return assertIsDefined(this._justiceDepartmentContactId, `unknown justice contact`);
  }

  constructor(
    readonly hasRenunciation: boolean,
    readonly ordreDuJour: OfficialReportOrdreDuJour,
    private readonly _justiceDepartmentContactId: bigint | null,
    readonly sessionMeeting: OfficialReportSessionMeeting,
    readonly presidentDeSeance: OfficialReportPresidentDeSeance,
    readonly secretaireDeSeance: OfficialReportSecretaireDeSeance,
    readonly members: OfficialReportMembersList,
    readonly manuallyEditedParts: PlainOfficialReportSnapshotManuallyEditedParts,
  ) {}

  diff(next: UpdateOfficialReportCommand['officialReport']): OfficialReportSnapshotDiff {
    const intro = this.introChanged(next) ? 'OUTDATED' : 'NOOP';
    const conclusion = this.conclusionChanged(next) ? 'OUTDATED' : 'NOOP';
    return {
      intro,
      conclusion,
      hasAny: intro === 'OUTDATED' || conclusion === 'OUTDATED',

      files: [],
    };
  }

  equals(next: UpdateOfficialReportCommand['officialReport']): boolean {
    return (
      this.introEquals(next) &&
      this.conclusionEquals(next) &&
      this.ordreDuJour.id === next.ordreDuJour.id &&
      this.ordreDuJour.date.equals(next.ordreDuJour.date) &&
      this.ordreDuJour.session.date.equals(next.ordreDuJour.session.date)
    );
  }

  /** whom the page names besides its propositions: the président de séance, the secrétaire de séance and the members present */
  prints(memberId: string): boolean {
    return (
      this.presidentDeSeance.id === memberId ||
      this.secretaireDeSeance.id === memberId ||
      this.members.members.get(memberId)?.isAbsent === false
    );
  }

  private introEquals(next: UpdateOfficialReportCommand['officialReport']): boolean {
    return (
      this.hasRenunciation === next.hasRenunciation &&
      this._justiceDepartmentContactId === next.justiceDepartmentContactId &&
      this.members.equals(next.members) &&
      this.sessionMeeting.scheduledOn(next.sessionMeeting.date) &&
      this.sessionMeeting.startsAt(next.sessionMeeting.start) &&
      this.presidentDeSeance.id === next.presidentDeSeance.id &&
      this.secretaireDeSeance.id === next.secretaireDeSeance.id
    );
  }

  private conclusionEquals(next: UpdateOfficialReportCommand['officialReport']): boolean {
    return (
      this.sessionMeeting.endsAt(next.sessionMeeting.end) &&
      this.secretaireDeSeance.id === next.secretaireDeSeance.id &&
      this.presidentDeSeance.id === next.presidentDeSeance.id
    );
  }

  private introChanged(next: UpdateOfficialReportCommand['officialReport']): boolean {
    return this.manuallyEditedParts.intro && !this.introEquals(next);
  }

  private conclusionChanged(next: UpdateOfficialReportCommand['officialReport']): boolean {
    return this.manuallyEditedParts.conclusion && !this.conclusionEquals(next);
  }

  static from(props: Omit<PlainOfficialReportSnapshot, 'files'>) {
    return new OfficialReportSnapshotMeta(
      props.hasRenunciation,
      props.ordreDuJour,
      props.justiceDepartmentContactId,
      props.sessionMeeting,
      props.presidentDeSeance,
      props.secretaireDeSeance,
      props.members,
      props.manuallyEditedPart,
    );
  }
}
