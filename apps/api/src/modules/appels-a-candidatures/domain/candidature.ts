import { DateOnly } from '../../../utils/date-only';

import type {
  AppelACandidaturesStatus,
  AppelACandidaturesType,
  LolfiJuridiction,
  TargetJuridictionType,
} from './appel-a-candidatures';
import { isVisibleToCandidates, periodOf } from './appel-a-candidatures-period';
import type { TargetPosition } from './target-position';
import { type TargetedJuridiction, targetedPostsOf } from './targeted-posts';

export const CANDIDATURE_STATUSES = ['SUBMITTED', 'WITHDRAWN'] as const;
export type CandidatureStatus = (typeof CANDIDATURE_STATUSES)[number];

/** whether the site checked the status of the magistrat when it was deposited */
export const CANDIDATURE_MAGISTRAT_STATUSES = ['VERIFIED', 'UNVERIFIED'] as const;
export type CandidatureMagistratStatus = (typeof CANDIDATURE_MAGISTRAT_STATUSES)[number];

export type RelatedMagistrat = { firstName: string; lastName: string; relationship: string };

/** a file the site sent before, under the name it carries in this version of the candidature */
export type CitedAttachment = { id: string; name: string };

/** what the site sends at each deposit, change or withdrawal of a candidature, the post as the site names it */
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
  /** the code of a juridiction whose head the appel targets or the id of a post of the Cour de cassation it targets */
  targetId: string;
};

/**
 * the post of a candidature: the head of a juridiction or a post of the Cour de cassation that keeps what it was should
 * the appel remove it
 */
export type CandidatureTarget =
  | {
      id: string;
      post: Pick<TargetPosition, 'chamber' | 'position' | 'precision' | 'profiled' | 'profiledPostId'>;
      type: 'POSITION';
    }
  | { id: string; type: 'JURIDICTION' };

/** the appel a candidature names, as the candidates see it */
export type AppelForCandidates = {
  deadline: DateOnly | null;
  /** for a general appel, the juridiction the candidature targets while it is open, none otherwise */
  openJuridictions: readonly LolfiJuridiction[];
  publishedOn: DateOnly | null;
  status: AppelACandidaturesStatus;
  targetJuridictions: readonly TargetedJuridiction[];
  targetJuridictionTypes: readonly TargetJuridictionType[];
  targetPositions: readonly TargetPosition[];
  type: AppelACandidaturesType;
};

/** the last version of a candidature Fondation has, what a later sending must not change */
export type StoredCandidature = {
  appelId: string;
  attachment: CitedAttachment | null;
  changedAt: Date;
  magistratId: string;
  /** the nomination_date of its magistrat in the last LOLFI extraction */
  magistratNominatedOn: DateOnly | null;
  status: CandidatureStatus;
  /** when it was deposited, as the latest sending Fondation took dates it */
  submittedAt: Date;
  target: CandidatureTarget;
};

/** what Fondation knows when a candidature comes in */
export type CandidatureReception = {
  /** whether Fondation has the attachment the sending cites, if any */
  appel: AppelForCandidates | null;
  attachmentReceived: boolean;
  magistratKnown: boolean;
  today: DateOnly;
};

/** the appel is not in the list the site reads */
export class UnknownAppel extends Error {}
export class UnknownMagistrat extends Error {}
/** the post is not among those the appel targets */
export class UnknownTarget extends Error {}
export class DeadlinePassed extends Error {}
/** a later sending names another appel, post or magistrat than the stored candidature */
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

/** a later sending of a stored candidature, which takes its place whole */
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

  /** null for a candidature Fondation does not have */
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
      // whatever became of the appel since the deposit, its deadline included: the magistrat can step back until the day
      // of their nomination. On the deposit Fondation has, never on the one the sending carries, and on the day the site
      // took the withdrawal, which it may resend once the nomination is known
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
   * A withdrawal is never refused for its attachment, the magistrat can always step back: citing one Fondation has not
   * received, it keeps the one the candidature has, if any
   */
  private attachmentOf(sent: SentCandidature, reception: CandidatureReception): CitedAttachment | null {
    if (!sent.attachment || reception.attachmentReceived) return sent.attachment;
    if (sent.status === 'WITHDRAWN') return this.stored?.attachment ?? null;

    throw new MissingAttachment();
  }
}

/**
 * The day a candidature closed, as of the day `on`: the nomination of its magistrat, read from the last LOLFI
 * extraction, after the day of its deposit and before `on`. A nomination the same day as the deposit or before leaves it
 * open, one still to come or falling on `on` too, and a withdrawal stays one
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

/** the post among those the appel targets (none when it targets no such post) */
function targetOf(targetId: string, appel: AppelForCandidates): CandidatureTarget | undefined {
  const posts = targetedPostsOf(appel, appel.openJuridictions);
  if (posts.juridictions.some(({ id }) => id === targetId)) return { id: targetId, type: 'JURIDICTION' };

  if (!posts.positions.some(({ id }) => id === targetId)) return undefined;
  const { chamber, position, precision, profiled, profiledPostId } = appel.targetPositions.find(
    ({ id }) => id === targetId,
  )!;
  return { id: targetId, post: { chamber, position, precision, profiled, profiledPostId }, type: 'POSITION' };
}
