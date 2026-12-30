import { assertIsDefined } from '../../../../../utils/is-defined';
import type { ProcesVerbalMembresList } from '../proces-verbal-membre-list';
import type { ProcesVerbalOrdreDuJour } from '../proces-verbal-ordre-du-jour';
import type { ProcesVerbalPresidentDeSeance } from '../proces-verbal-president-de-seance';
import type { ProcesVerbalSecretaireDeSeance } from '../proces-verbal-secretaire-de-seance';
import type { ProcesVerbalSessionMeeting } from '../proces-verbal-session-meeting';
import type { ProcesVerbalSnapshotDiff, UpdateProcesVerbalCommand } from '../proces-verbal-types';

import type {
  PlainProcesVerbalSnapshot,
  PlainProcesVerbalSnapshotManuallyEditedParts,
} from './proces-verbal-snapshot';

export class ProcesVerbalSnapshotMeta {
  get representantDsjId(): bigint {
    return assertIsDefined(this._representantDsjId, `unknown représentant de la DSJ`);
  }

  constructor(
    readonly hasRenunciation: boolean,
    readonly ordreDuJour: ProcesVerbalOrdreDuJour,
    private readonly _representantDsjId: bigint | null,
    readonly sessionMeeting: ProcesVerbalSessionMeeting,
    readonly presidentDeSeance: ProcesVerbalPresidentDeSeance,
    readonly secretaireDeSeance: ProcesVerbalSecretaireDeSeance,
    readonly membres: ProcesVerbalMembresList,
    readonly manuallyEditedParts: PlainProcesVerbalSnapshotManuallyEditedParts,
  ) {}

  diff(next: UpdateProcesVerbalCommand['procesVerbal']): ProcesVerbalSnapshotDiff {
    const intro = this.introChanged(next) ? 'OUTDATED' : 'NOOP';
    const conclusion = this.conclusionChanged(next) ? 'OUTDATED' : 'NOOP';
    return {
      intro,
      conclusion,
      hasAny: intro === 'OUTDATED' || conclusion === 'OUTDATED',

      propositions: [],
    };
  }

  equals(next: UpdateProcesVerbalCommand['procesVerbal']): boolean {
    return (
      this.introEquals(next) &&
      this.conclusionEquals(next) &&
      this.ordreDuJour.id === next.ordreDuJour.id &&
      this.ordreDuJour.date.equals(next.ordreDuJour.date) &&
      this.ordreDuJour.session.date.equals(next.ordreDuJour.session.date)
    );
  }

  /** whom the page names besides its propositions: the président de séance, the secrétaire de séance and the membres present */
  prints(membreId: string): boolean {
    return (
      this.presidentDeSeance.id === membreId ||
      this.secretaireDeSeance.id === membreId ||
      this.membres.membres.get(membreId)?.isAbsent === false
    );
  }

  private introEquals(next: UpdateProcesVerbalCommand['procesVerbal']): boolean {
    return (
      this.hasRenunciation === next.hasRenunciation &&
      this._representantDsjId === next.representantDsjId &&
      this.membres.equals(next.membres) &&
      this.sessionMeeting.scheduledOn(next.sessionMeeting.date) &&
      this.sessionMeeting.startsAt(next.sessionMeeting.start) &&
      this.presidentDeSeance.id === next.presidentDeSeance.id &&
      this.secretaireDeSeance.id === next.secretaireDeSeance.id
    );
  }

  private conclusionEquals(next: UpdateProcesVerbalCommand['procesVerbal']): boolean {
    return (
      this.sessionMeeting.endsAt(next.sessionMeeting.end) &&
      this.secretaireDeSeance.id === next.secretaireDeSeance.id &&
      this.presidentDeSeance.id === next.presidentDeSeance.id
    );
  }

  private introChanged(next: UpdateProcesVerbalCommand['procesVerbal']): boolean {
    return this.manuallyEditedParts.intro && !this.introEquals(next);
  }

  private conclusionChanged(next: UpdateProcesVerbalCommand['procesVerbal']): boolean {
    return this.manuallyEditedParts.conclusion && !this.conclusionEquals(next);
  }

  static from(props: Omit<PlainProcesVerbalSnapshot, 'propositions'>) {
    return new ProcesVerbalSnapshotMeta(
      props.hasRenunciation,
      props.ordreDuJour,
      props.representantDsjId,
      props.sessionMeeting,
      props.presidentDeSeance,
      props.secretaireDeSeance,
      props.membres,
      props.manuallyEditedPart,
    );
  }
}
