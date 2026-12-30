import { DateOnly } from '../../../utils/date-only';

import type {
  AppelACandidaturesStatus,
  AppelACandidaturesType,
  LolfiJuridiction,
  TargetJuridictionType,
} from './appel-a-candidatures';
import { isVisibleToCandidates, periodOf } from './appel-a-candidatures-period';
import type { TargetPoste } from './target-poste';
import { type TargetedJuridiction, targetedPostesOf } from './targeted-postes';

export const CANDIDATURE_STATUSES = ['SUBMITTED', 'WITHDRAWN'] as const;
export type CandidatureStatus = (typeof CANDIDATURE_STATUSES)[number];

export const CANDIDATURE_MAGISTRAT_STATUSES = ['VERIFIED', 'UNVERIFIED'] as const;
export type CandidatureMagistratStatus = (typeof CANDIDATURE_MAGISTRAT_STATUSES)[number];

export type RelatedMagistrat = { firstName: string; lastName: string; relationship: string };

export type CitedAttachment = { id: string; name: string };

export type SentCandidature = {
  appelId: string;
  attachment: CitedAttachment | null;
  changedAt: Date;
  comment: string | null;
  contact: { email: string; phone: string };
  id: string;
  magistratId: string;
  magistratStatus: CandidatureMagistratStatus;
  priorProfession: { endedOn: DateOnly; profession: string; workplace: string } | null;
  relatedMagistrats: readonly RelatedMagistrat[];
  spouse: { profession: string; workplace: string } | null;
  status: CandidatureStatus;
  submittedAt: Date;
  /** the code of a juridiction whose head the appel targets or the id of a poste of the Cour de cassation it targets */
  targetId: string;
};

/** a poste of the Cour de cassation keeps what it was should the appel remove it */
export type CandidatureTarget =
  | {
      id: string;
      poste: Pick<TargetPoste, 'chamber' | 'fonction' | 'posteProfileId' | 'precision' | 'profiled'>;
      type: 'POSTE';
    }
  | { id: string; type: 'JURIDICTION' };

export type AppelForCandidates = {
  deadline: DateOnly | null;
  /** for a general appel, the juridiction the candidature targets while it is open, none otherwise */
  openJuridictions: readonly LolfiJuridiction[];
  publishedOn: DateOnly | null;
  status: AppelACandidaturesStatus;
  targetJuridictions: readonly TargetedJuridiction[];
  targetJuridictionTypes: readonly TargetJuridictionType[];
  targetPostes: readonly TargetPoste[];
  type: AppelACandidaturesType;
};

export type StoredCandidature = {
  appelId: string;
  attachment: CitedAttachment | null;
  changedAt: Date;
  magistratId: string;
  /** from the last LOLFI extraction */
  magistratNominatedOn: DateOnly | null;
  status: CandidatureStatus;
  submittedAt: Date;
  target: CandidatureTarget;
};

export type CandidatureReception = {
  appel: AppelForCandidates | null;
  attachmentReceived: boolean;
  magistratKnown: boolean;
  today: DateOnly;
};

export class UnknownAppel extends Error {}
export class UnknownMagistrat extends Error {}
export class UnknownTarget extends Error {}
export class DeadlinePassed extends Error {}
export class CandidatureMismatch extends Error {}
/** a withdrawal is final: a new deposit takes a new identifier */
export class CandidatureWithdrawn extends Error {}
/** the nomination of its magistrat closed it: the magistrat can no longer step back */
export class CandidatureClosed extends Error {}
/** the site sends the attachment before the candidature that cites it */
export class MissingAttachment extends Error {}

export class CandidatureReceived {
  constructor(readonly candidature: Omit<SentCandidature, 'targetId'> & { target: CandidatureTarget }) {}
}

export class CandidatureReplaced {
  constructor(readonly candidature: CandidatureReceived['candidature']) {}
}

export type CandidatureEvent = CandidatureReceived | CandidatureReplaced;

export class Candidature {
  readonly #messages: CandidatureEvent[] = [];

  private constructor(private readonly stored: StoredCandidature | null) {}

  get messages(): readonly CandidatureEvent[] {
    return this.#messages;
  }

  static from(stored: StoredCandidature | null): Candidature {
    return new Candidature(stored);
  }

  receive(sent: SentCandidature, reception: CandidatureReception): void {
    const { targetId, ...candidature } = sent;
    const { stored } = this;
    if (stored) {
      // the site may send them out of order: the latest change wins, and the first one received at the same time
      if (sent.changedAt <= stored.changedAt) return;
      const { appelId, magistratId, target } = stored;
      if (sent.appelId !== appelId || sent.magistratId !== magistratId || targetId !== target.id)
        throw new CandidatureMismatch();
      if (stored.status === 'WITHDRAWN') {
        if (sent.status === 'SUBMITTED') throw new CandidatureWithdrawn();
        // withdrawn already: the first withdrawal keeps its date
        return;
      }
      // The magistrat can step back until the day of their nomination, whatever became of the appel. Read on the day
      // the site took the withdrawal: it may resend it once the nomination is known
      if (sent.status === 'WITHDRAWN') {
        if (closedOn(stored, stored.magistratNominatedOn, DateOnly.fromInstantInParis(sent.changedAt)))
          throw new CandidatureClosed();
        this.#messages.push(
          new CandidatureReplaced({ ...candidature, attachment: this.attachmentOf(sent, reception), target }),
        );
        return;
      }
    }

    const { appel, today } = reception;
    if (!appel || !isVisibleToCandidates(appel, today)) throw new UnknownAppel();
    if (!reception.magistratKnown) throw new UnknownMagistrat();

    const target = targetOf(targetId, appel);
    if (!target) throw new UnknownTarget();
    // on the day the site changed it, not the day it comes in: the site resends what Fondation could not take
    const changedOn = DateOnly.fromInstantInParis(sent.changedAt);
    if (sent.status === 'SUBMITTED' && periodOf(appel, changedOn) === 'PAST') throw new DeadlinePassed();
    const version = { ...candidature, attachment: this.attachmentOf(sent, reception), target };

    this.#messages.push(stored ? new CandidatureReplaced(version) : new CandidatureReceived(version));
  }

  /**
   * A withdrawal is never refused for its attachment: citing one Fondation has not received, it keeps the one the
   * candidature has
   */
  private attachmentOf(sent: SentCandidature, reception: CandidatureReception): CitedAttachment | null {
    if (!sent.attachment || reception.attachmentReceived) return sent.attachment;
    if (sent.status === 'WITHDRAWN') return this.stored?.attachment ?? null;

    throw new MissingAttachment();
  }
}

/**
 * A nomination on the day of the deposit or before leaves the candidature open, and so does one on the day `on` or
 * still to come
 */
export function closedOn(
  candidature: { status: CandidatureStatus; submittedAt: Date },
  nominatedOn: DateOnly | null,
  on: DateOnly,
): DateOnly | null {
  if (candidature.status !== 'SUBMITTED' || !nominatedOn) return null;
  const deposited = DateOnly.fromInstantInParis(candidature.submittedAt);
  return nominatedOn.isAfter(deposited) && on.isAfter(nominatedOn) ? nominatedOn : null;
}

function targetOf(targetId: string, appel: AppelForCandidates): CandidatureTarget | undefined {
  const postes = targetedPostesOf(appel, appel.openJuridictions);
  if (postes.juridictions.some(({ id }) => id === targetId)) return { id: targetId, type: 'JURIDICTION' };

  if (!postes.postes.some(({ id }) => id === targetId)) return undefined;
  const { chamber, fonction, posteProfileId, precision, profiled } = appel.targetPostes.find(
    ({ id }) => id === targetId,
  )!;
  return { id: targetId, poste: { chamber, fonction, posteProfileId, precision, profiled }, type: 'POSTE' };
}
