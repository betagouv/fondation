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
  constructor(readonly nominationFileId: string) {
    super();
  }
}

export class ObservationAlreadyExist extends Error {
  constructor(
    readonly nominationFileIds: readonly string[],
    readonly magistratId: string,
  ) {
    super();
  }
}

export class ObservationCreated {
  constructor(
    readonly id: string,
    readonly nominationFileId: string,
    readonly sessionId: string,
    readonly magistratId: string,
    readonly dateReception: Date,
    readonly createdByUserId: string,
    readonly description: string,
  ) {}
}

export class ObservationFilesAttached {
  constructor(
    readonly observationId: string,
    readonly files: readonly { id: string }[],
  ) {}
}

export class ObservationFileLinked {
  constructor(
    readonly id: string,
    readonly file: { observationId: string; fileId: string },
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

export class ObservationFilesDetached {
  constructor(
    readonly observationId: string,
    readonly fileIds: readonly string[],
  ) {}
}

// a file linked from another observation is a copy of its own: renaming one leaves the other as it is
export class ObservationFileRenamed {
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
export type ObservableNominationFile = { id: string; observations: readonly { magistratId: string }[] };

type ObservationEvent =
  | ObservationCreated
  | ObservationFilesAttached
  | ObservationDeleted
  | ObservationUpdated
  | ObservationFilesDetached
  | ObservationFileRenamed
  | ObservationMembreCommentWritten
  | ObservationMembreCommentScreenshotsAttached
  | ObservationFollowedUp
  | ObservationFileLinked
  | ObservationBlockEmptied
  | ObservationBlockReopened;

export class Observation {
  private constructor(
    readonly id: Id<'ObservationId'>,
    readonly nominationFileId: string,
    readonly sessionId: string,
    readonly magistratId: string,
    readonly dateReception: Date,
  ) {}

  static create(command: {
    nominationFile: ObservableNominationFile;
    magistratId: string;
    dateReception: Date;
    createdByUserId: string;
    description: string | null | undefined;
    sessionId: string;
    linkedFiles: readonly { observationId: string; fileId: string }[];
    files: readonly { id: string }[];
  }): Observation {
    this.assertNominationFileIsObservable(command.magistratId, command.nominationFile);

    const id = makeId('ObservationId');
    const observation = new Observation(
      id,
      command.nominationFile.id,
      command.sessionId,
      command.magistratId,
      command.dateReception,
    );

    observation.#messages.push(
      new ObservationCreated(
        id,
        command.nominationFile.id,
        command.sessionId,
        command.magistratId,
        command.dateReception,
        command.createdByUserId,
        (command.description || '').trim(),
      ),
      new ObservationBlockReopened(command.sessionId, command.magistratId),
    );

    observation.attachFiles({ files: command.files });
    observation.linkFiles({ files: command.linkedFiles });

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
    linkedFiles: readonly { fileId: string; observationId: string }[];
    magistratId: string;
    nominationFiles: readonly [ObservableNominationFile, ...ObservableNominationFile[]];
    sessionId: string;
  }): Observation[] {
    const [first, ...others] = command.nominationFiles;
    const holder = Observation.create({ ...command, nominationFile: first });
    const copies = command.files.map(({ id }) => ({ fileId: id, observationId: holder.id }));
    return [
      holder,
      ...others.map((nominationFile) =>
        Observation.create({
          ...command,
          files: [],
          linkedFiles: [...command.linkedFiles, ...copies],
          nominationFile,
        }),
      ),
    ];
  }

  static from(props: {
    id: string;
    nominationFileId: string;
    sessionId: string;
    magistratId: string;
    dateReception: Date;
  }): Observation {
    return new Observation(
      makeId('ObservationId', props.id),
      props.nominationFileId,
      props.sessionId,
      props.magistratId,
      props.dateReception,
    );
  }

  static canEdit(props: { isArchived: boolean; role: RoleEnum }): boolean {
    return !props.isArchived && isSecretariat(props.role);
  }

  /** files are still added to a figé dossier, but those it holds stay as they are */
  static canManageAttachments(props: { canEdit: boolean; isNominationFileLocked: boolean }): boolean {
    return props.canEdit && !props.isNominationFileLocked;
  }

  attachFiles(command: { files: readonly { id: string }[] }): void {
    if (command.files.length === 0) return;

    this.#messages.push(new ObservationFilesAttached(this.id, command.files));
  }

  linkFiles(command: { files: readonly { observationId: string; fileId: string }[] }): void {
    if (command.files.length === 0) return;

    for (const file of command.files) {
      this.#messages.push(new ObservationFileLinked(this.id, file));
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

  detachFiles(command: { fileIds: readonly string[]; isNominationFileLocked: boolean }): void {
    if (command.fileIds.length === 0) return;
    this.assertsAttachmentsUnlocked(command);

    this.#messages.push(new ObservationFilesDetached(this.id, command.fileIds));
  }

  renameFile(command: { fileId: string; isNominationFileLocked: boolean; name: string }): void {
    this.assertsAttachmentsUnlocked(command);

    this.#messages.push(new ObservationFileRenamed(this.id, command.fileId, command.name));
  }

  /** a rapporteur of the file comments the observation for themselves; the secrétariat général edits the observation itself */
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

  private assertsAttachmentsUnlocked(command: { isNominationFileLocked: boolean }): void {
    if (command.isNominationFileLocked) throw new ObservationAttachmentsLocked(this.nominationFileId);
  }

  /** an observant observes a proposition once */
  static canObserve(command: { magistratId: string; nominationFile: ObservableNominationFile }): boolean {
    return !command.nominationFile.observations.some(
      ({ magistratId }) => magistratId === command.magistratId,
    );
  }

  private static assertNominationFileIsObservable(
    magistratId: string,
    nominationFile: ObservableNominationFile,
  ): asserts nominationFile {
    if (!Observation.canObserve({ magistratId, nominationFile })) {
      throw new ObservationAlreadyExist([nominationFile.id], magistratId);
    }
  }

  readonly #messages: ObservationEvent[] = [];
  get messages(): readonly ObservationEvent[] {
    return this.#messages;
  }
}
