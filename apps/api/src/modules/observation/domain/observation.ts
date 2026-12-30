import { Id, makeId } from '../../../utils/id';
import {
  type Impersonation,
  personalContentVisibility,
  type PersonalContentVisibility,
} from '../../shared/policies/personal-content.policies';
import { isSecretariat, type RoleEnum } from '../../shared/role.enum';

import { ObservationFollowUp } from './observation-follow-up';

type Commenter = {
  impersonation: Impersonation | undefined;
  rapporteurIds: readonly string[];
  userId: string;
};

export class UserNotAllowedToAttachScreenshotsError extends Error {
  constructor() {
    super();
  }
}

export class UserNotAllowedToWriteCommentError extends Error {
  constructor() {
    super();
  }
}

export class ObservationAttachmentsLocked extends Error {
  constructor(readonly propositionId: string) {
    super();
  }
}

export class ObservationAlreadyExist extends Error {
  constructor(
    readonly propositionIds: readonly string[],
    readonly magistratId: string,
  ) {
    super();
  }
}

export class ObservationCreated {
  constructor(
    readonly id: string,
    readonly propositionId: string,
    readonly sessionId: string,
    readonly magistratId: string,
    readonly dateReception: Date,
    readonly createdByUserId: string,
    readonly description: string,
  ) {}
}

export class ObservationAttachmentsAdded {
  constructor(
    readonly observationId: string,
    readonly files: readonly { id: string }[],
  ) {}
}

export class ObservationAttachmentLinked {
  constructor(
    readonly id: string,
    readonly attachment: { observationId: string; fileId: string },
  ) {}
}

export class ObservationDeleted {
  constructor(readonly id: string) {}
}

// the bloc d'observations of an observant in a session has no observation left: their audition and the
// tracking of the bloc, which exist once per bloc, have no subject anymore
export class ObservationBlockEmptied {
  constructor(
    readonly sessionId: string,
    readonly magistratId: string,
    readonly userId: string,
    readonly impersonatorId: string | null,
  ) {}
}

// an observation joins the bloc d'observations of an observant in a session: the bloc needs handling again,
// so its tracking goes back in progress and keeps its comment
export class ObservationBlockReopened {
  constructor(
    readonly sessionId: string,
    readonly magistratId: string,
  ) {}
}

export class ObservationUpdated {
  constructor(
    readonly id: string,
    readonly data: {
      dateReception: Date;
      magistratId: string;
      description: string;
    },
  ) {}
}

export class ObservationAttachmentsRemoved {
  constructor(
    readonly observationId: string,
    readonly fileIds: readonly string[],
  ) {}
}

// an attachment linked from another observation is a copy of its own: renaming one leaves the other as it is
export class ObservationAttachmentRenamed {
  constructor(
    readonly observationId: string,
    readonly fileId: string,
    readonly name: string,
  ) {}
}

export class ObservationMembreCommentWritten {
  constructor(
    readonly observationId: string,
    readonly userId: string,
    readonly comment: string,
  ) {}
}

export class ObservationMembreCommentScreenshotsAttached {
  constructor(
    readonly observationId: string,
    readonly userId: string,
    readonly files: readonly { id: string }[],
  ) {}
}

export class ObservationFollowedUp {
  constructor(
    readonly id: string,
    readonly followUp: ObservationFollowUp | null,
    readonly userId: string | null,
  ) {}
}

/** a proposition with the observations its observant already made on it */
export type ObservableProposition = { id: string; observations: readonly { magistratId: string }[] };

type ObservationEvent =
  | ObservationCreated
  | ObservationAttachmentsAdded
  | ObservationDeleted
  | ObservationUpdated
  | ObservationAttachmentsRemoved
  | ObservationAttachmentRenamed
  | ObservationMembreCommentWritten
  | ObservationMembreCommentScreenshotsAttached
  | ObservationFollowedUp
  | ObservationAttachmentLinked
  | ObservationBlockEmptied
  | ObservationBlockReopened;

export class Observation {
  private constructor(
    readonly id: Id<'ObservationId'>,
    readonly propositionId: string,
    readonly sessionId: string,
    readonly magistratId: string,
    readonly dateReception: Date,
  ) {}

  static create(command: {
    proposition: ObservableProposition;
    magistratId: string;
    dateReception: Date;
    createdByUserId: string;
    description: string | null | undefined;
    sessionId: string;
    linkedAttachments: readonly { observationId: string; fileId: string }[];
    files: readonly { id: string }[];
  }): Observation {
    this.assertPropositionIsObservable(command.magistratId, command.proposition);

    const id = makeId('ObservationId');
    const observation = new Observation(
      id,
      command.proposition.id,
      command.sessionId,
      command.magistratId,
      command.dateReception,
    );

    observation.#messages.push(
      new ObservationCreated(
        id,
        command.proposition.id,
        command.sessionId,
        command.magistratId,
        command.dateReception,
        command.createdByUserId,
        (command.description || '').trim(),
      ),
      new ObservationBlockReopened(command.sessionId, command.magistratId),
    );

    observation.addAttachments({ files: command.files });
    observation.linkAttachments({ attachments: command.linkedAttachments });

    return observation;
  }

  /**
   * the same observation on each proposition, refused on all of them when the observant observed one already;
   * the files are uploaded once, held by the first observation, and the others link copies of them
   */
  static createOnEach(command: {
    createdByUserId: string;
    dateReception: Date;
    description: string | null | undefined;
    files: readonly { id: string }[];
    linkedAttachments: readonly { fileId: string; observationId: string }[];
    magistratId: string;
    propositions: readonly [ObservableProposition, ...ObservableProposition[]];
    sessionId: string;
  }): Observation[] {
    const [first, ...others] = command.propositions;
    const holder = Observation.create({ ...command, proposition: first });
    const copies = command.files.map(({ id }) => ({ fileId: id, observationId: holder.id }));
    return [
      holder,
      ...others.map((proposition) =>
        Observation.create({
          ...command,
          files: [],
          linkedAttachments: [...command.linkedAttachments, ...copies],
          proposition,
        }),
      ),
    ];
  }

  static from(props: {
    id: string;
    propositionId: string;
    sessionId: string;
    magistratId: string;
    dateReception: Date;
  }): Observation {
    return new Observation(
      makeId('ObservationId', props.id),
      props.propositionId,
      props.sessionId,
      props.magistratId,
      props.dateReception,
    );
  }

  static canEdit(props: { isArchived: boolean; role: RoleEnum }): boolean {
    return !props.isArchived && isSecretariat(props.role);
  }

  /** attachments are still added to a proposition figée, but those it holds stay as they are */
  static canManageAttachments(props: { canEdit: boolean; isPropositionLocked: boolean }): boolean {
    return props.canEdit && !props.isPropositionLocked;
  }

  addAttachments(command: { files: readonly { id: string }[] }): void {
    if (command.files.length === 0) return;

    this.#messages.push(new ObservationAttachmentsAdded(this.id, command.files));
  }

  linkAttachments(command: { attachments: readonly { observationId: string; fileId: string }[] }): void {
    if (command.attachments.length === 0) return;

    for (const attachment of command.attachments) {
      this.#messages.push(new ObservationAttachmentLinked(this.id, attachment));
    }
  }

  delete(command: { impersonatorId: string | null; isLastOfObservant: boolean; userId: string }): void {
    this.#messages.push(new ObservationDeleted(this.id));
    if (command.isLastOfObservant) this.emptyBlock(command);
  }

  private emptyBlock(command: { impersonatorId: string | null; userId: string }): void {
    this.#messages.push(
      new ObservationBlockEmptied(this.sessionId, this.magistratId, command.userId, command.impersonatorId),
    );
  }

  update(command: {
    dateReception: Date;
    description: string | undefined | null;
    impersonatorId: string | null;
    // whether the observant being replaced has no other observation in the session
    isLastOfObservant: boolean;
    magistratId: string;
    userId: string;
  }): void {
    this.#messages.push(
      new ObservationUpdated(this.id, {
        dateReception: command.dateReception,
        description: command.description?.trim() ?? '',
        magistratId: command.magistratId,
      }),
    );
    if (command.magistratId === this.magistratId) return;

    if (command.isLastOfObservant) this.emptyBlock(command);
    this.#messages.push(new ObservationBlockReopened(this.sessionId, command.magistratId));
  }

  removeAttachments(command: { fileIds: readonly string[]; isPropositionLocked: boolean }): void {
    if (command.fileIds.length === 0) return;
    this.assertsAttachmentsUnlocked(command);

    this.#messages.push(new ObservationAttachmentsRemoved(this.id, command.fileIds));
  }

  renameAttachment(command: { fileId: string; isPropositionLocked: boolean; name: string }): void {
    this.assertsAttachmentsUnlocked(command);

    this.#messages.push(new ObservationAttachmentRenamed(this.id, command.fileId, command.name));
  }

  /** a rapporteur of the proposition comments the observation for themselves; the secrétariat général edits the observation itself */
  static canComment(reader: Commenter): boolean {
    return Observation.isRapporteur(reader) && personalContentVisibility(reader) === 'VISIBLE';
  }

  /** a former rapporteur's comment stays readable, never to the admin impersonating them */
  static membreCommentVisibility(
    reader: Commenter,
    comment: { exists: boolean },
  ): PersonalContentVisibility | null {
    if (personalContentVisibility(reader) === 'PRIVATE')
      return Observation.isRapporteur(reader) ? 'PRIVATE' : null;

    return comment.exists ? 'VISIBLE' : null;
  }

  private static isRapporteur(reader: Commenter): boolean {
    return reader.rapporteurIds.includes(reader.userId);
  }

  attachMembreCommentScreenshots(command: Commenter & { files: readonly { id: string }[] }): void {
    if (!Observation.canComment(command)) {
      throw new UserNotAllowedToAttachScreenshotsError();
    }

    if (command.files.length === 0) return;

    this.#messages.push(
      new ObservationMembreCommentScreenshotsAttached(this.id, command.userId, command.files),
    );
  }

  writeMembreComment(command: Commenter & { comment: string }): void {
    if (!Observation.canComment(command)) {
      throw new UserNotAllowedToWriteCommentError();
    }

    this.#messages.push(new ObservationMembreCommentWritten(this.id, command.userId, command.comment));
  }

  followUpWith(command: { followUp: string | null; comment: string | null; userId: string | null }): void {
    if (command.followUp === null) {
      this.#messages.push(new ObservationFollowedUp(this.id, null, null));
      return;
    }

    const followUp = ObservationFollowUp.from({
      followUp: command.followUp,
      comment: command.comment,
    });
    this.#messages.push(new ObservationFollowedUp(this.id, followUp, command.userId));
  }

  private assertsAttachmentsUnlocked(command: { isPropositionLocked: boolean }): void {
    if (command.isPropositionLocked) throw new ObservationAttachmentsLocked(this.propositionId);
  }

  /** an observant observes a proposition once */
  static canObserve(command: { magistratId: string; proposition: ObservableProposition }): boolean {
    return !command.proposition.observations.some(({ magistratId }) => magistratId === command.magistratId);
  }

  private static assertPropositionIsObservable(
    magistratId: string,
    proposition: ObservableProposition,
  ): asserts proposition {
    if (!Observation.canObserve({ magistratId, proposition })) {
      throw new ObservationAlreadyExist([proposition.id], magistratId);
    }
  }

  readonly #messages: ObservationEvent[] = [];
  get messages(): readonly ObservationEvent[] {
    return this.#messages;
  }
}
