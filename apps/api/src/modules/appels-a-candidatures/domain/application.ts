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

export const APPLICATION_STATUSES = ['SUBMITTED', 'WITHDRAWN'] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** whether the site checked the status of the magistrat when it was deposited */
export const APPLICATION_MAGISTRAT_STATUSES = ['VERIFIED', 'UNVERIFIED'] as const;
export type ApplicationMagistratStatus = (typeof APPLICATION_MAGISTRAT_STATUSES)[number];

export type RelatedMagistrat = { firstName: string; lastName: string; relationship: string };

/** a file the site sent before, under the name it carries in this version of the application */
export type CitedAttachment = { id: string; name: string };

/** what the site sends at each deposit, change or withdrawal of an application, the post as the site names it */
export type SentApplication = {
  appelId: string;
  attachment: CitedAttachment | null;
  changedAt: Date;
  comment: string | null;
  contact: { email: string; phone: string };
  id: string;
  magistratId: string;
  magistratStatus: ApplicationMagistratStatus;
  priorProfession: { endedOn: DateOnly; profession: string; workplace: string } | null;
  relatedMagistrats: readonly RelatedMagistrat[];
  spouse: { profession: string; workplace: string } | null;
  status: ApplicationStatus;
  submittedAt: Date;
  /** the code of a juridiction whose head the appel targets or the id of a post of the Cour de cassation it targets */
  targetId: string;
};

/**
 * the post of an application: the head of a juridiction or a post of the Cour de cassation that keeps what it was should
 * the appel remove it
 */
export type ApplicationTarget =
  | {
      id: string;
      post: Pick<TargetPosition, 'chamber' | 'position' | 'precision' | 'profiled' | 'profiledPostId'>;
      type: 'POSITION';
    }
  | { id: string; type: 'JURIDICTION' };

/** the appel an application names, as the candidates see it */
export type AppelForCandidates = {
  deadline: DateOnly | null;
  /** for a general appel, the juridiction the application targets while it is open, none otherwise */
  openJuridictions: readonly LolfiJuridiction[];
  publishedOn: DateOnly | null;
  status: AppelACandidaturesStatus;
  targetJuridictions: readonly TargetedJuridiction[];
  targetJuridictionTypes: readonly TargetJuridictionType[];
  targetPositions: readonly TargetPosition[];
  type: AppelACandidaturesType;
};

/** the last version of an application Fondation has, what a later sending must not change */
export type StoredApplication = {
  appelId: string;
  attachment: CitedAttachment | null;
  changedAt: Date;
  magistratId: string;
  /** the nomination_date of its magistrat in the last LOLFI extraction */
  magistratNominatedOn: DateOnly | null;
  status: ApplicationStatus;
  /** when it was deposited, as the latest sending Fondation took dates it */
  submittedAt: Date;
  target: ApplicationTarget;
};

/** what Fondation knows when an application comes in */
export type ApplicationReception = {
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
/** a later sending names another appel, post or magistrat than the stored application */
export class ApplicationMismatch extends Error {}
/** a withdrawal is final: a new deposit takes a new identifier */
export class ApplicationWithdrawn extends Error {}
/** the nomination of its magistrat closed it: the magistrat can no longer step back */
export class ApplicationClosed extends Error {}
/** the site sends the attachment before the application that cites it */
export class MissingAttachment extends Error {}

export class ApplicationReceived {
  constructor(readonly application: Omit<SentApplication, 'targetId'> & { target: ApplicationTarget }) {}
}

/** a later sending of a stored application, which takes its place whole */
export class ApplicationReplaced {
  constructor(readonly application: ApplicationReceived['application']) {}
}

export type ApplicationEvent = ApplicationReceived | ApplicationReplaced;

export class Application {
  readonly #messages: ApplicationEvent[] = [];

  private constructor(private readonly stored: StoredApplication | null) {}

  get messages(): readonly ApplicationEvent[] {
    return this.#messages;
  }

  /** null for an application Fondation does not have */
  static from(stored: StoredApplication | null): Application {
    return new Application(stored);
  }

  receive(sent: SentApplication, reception: ApplicationReception): void {
    const { targetId, ...application } = sent;
    const { stored } = this;
    if (stored) {
      // the site may send them out of order: the latest change wins, and the first one received at the same time
      if (sent.changedAt <= stored.changedAt) return;
      const { appelId, magistratId, target } = stored;
      if (sent.appelId !== appelId || sent.magistratId !== magistratId || targetId !== target.id)
        throw new ApplicationMismatch();
      if (stored.status === 'WITHDRAWN') {
        if (sent.status === 'SUBMITTED') throw new ApplicationWithdrawn();
        // withdrawn already: the first withdrawal keeps its date
        return;
      }
      // whatever became of the appel since the deposit, its deadline included: the magistrat can step back until the day
      // of their nomination. On the deposit Fondation has, never on the one the sending carries, and on the day the site
      // took the withdrawal, which it may resend once the nomination is known
      if (sent.status === 'WITHDRAWN') {
        if (closedOn(stored, stored.magistratNominatedOn, DateOnly.fromInstantInParis(sent.changedAt)))
          throw new ApplicationClosed();
        this.#messages.push(
          new ApplicationReplaced({ ...application, attachment: this.attachmentOf(sent, reception), target }),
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
    const version = { ...application, attachment: this.attachmentOf(sent, reception), target };

    this.#messages.push(stored ? new ApplicationReplaced(version) : new ApplicationReceived(version));
  }

  /**
   * A withdrawal is never refused for its attachment, the magistrat can always step back: citing one Fondation has not
   * received, it keeps the one the application has, if any
   */
  private attachmentOf(sent: SentApplication, reception: ApplicationReception): CitedAttachment | null {
    if (!sent.attachment || reception.attachmentReceived) return sent.attachment;
    if (sent.status === 'WITHDRAWN') return this.stored?.attachment ?? null;

    throw new MissingAttachment();
  }
}

/**
 * The day an application closed, as of the day `on`: the nomination of its magistrat, read from the last LOLFI
 * extraction, after the day of its deposit and before `on`. A nomination the same day as the deposit or before leaves it
 * open, one still to come or falling on `on` too, and a withdrawal stays one
 */
export function closedOn(
  application: { status: ApplicationStatus; submittedAt: Date },
  nominatedOn: DateOnly | null,
  on: DateOnly,
): DateOnly | null {
  if (application.status !== 'SUBMITTED' || !nominatedOn) return null;
  const deposited = DateOnly.fromInstantInParis(application.submittedAt);
  return nominatedOn.isAfter(deposited) && on.isAfter(nominatedOn) ? nominatedOn : null;
}

/** the post among those the appel targets (none when it targets no such post) */
function targetOf(targetId: string, appel: AppelForCandidates): ApplicationTarget | undefined {
  const posts = targetedPostsOf(appel, appel.openJuridictions);
  if (posts.juridictions.some(({ id }) => id === targetId)) return { id: targetId, type: 'JURIDICTION' };

  if (!posts.positions.some(({ id }) => id === targetId)) return undefined;
  const { chamber, position, precision, profiled, profiledPostId } = appel.targetPositions.find(
    ({ id }) => id === targetId,
  )!;
  return { id: targetId, post: { chamber, position, precision, profiled, profiledPostId }, type: 'POSITION' };
}
