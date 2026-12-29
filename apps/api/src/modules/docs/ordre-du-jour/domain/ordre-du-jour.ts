import { DateOnly } from '../../../../utils/date-only';
import { Id, makeId } from '../../../../utils/id';
import { assertIsDefined } from '../../../../utils/is-defined';
import { GenderEnum } from '../../../shared/gender.enum';
import { UserFonctionAuCsmEnum } from '../../../shared/user-fonction-au-csm.enum';
import { type DocSystemUpdateCause } from '../../shared/domain/doc-system-update-cause';
import { canDiscardDraft, canValidateDocument } from '../../shared/domain/document.policies';
import { type DraftChanges } from '../../shared/domain/draft-changes-by';
import { type CurrentNames, type NamedMembre, NO_CURRENT_NAMES } from '../../shared/domain/named-membre';

import { OrdreDuJourNominationFile } from './ordre-du-jour-nomination-file';
import {
  type OrdreDuJourPresidentDeSeanceName,
  OrdreDuJourFilesDiff,
  OrdreDuJourFilesRapporteursDiff,
  OrdreDuJourMetadataDiff,
  OrdreDuJourSnapshot,
} from './ordre-du-jour-snapshot';

export type OrdreDuJourPresidentDeSeance = {
  firstName: string;
  fonctionAuCsm: UserFonctionAuCsmEnum | null;
  gender: GenderEnum;
  id: string;
  lastName: string;
  titre: string | null;
};

export class OrdreDuJourCreated {
  constructor(
    readonly ordreDuJourId: Id<'OrdreDuJourId'>,
    readonly sessionId: Id<'SessionId'>,
    readonly authorId: Id<'AuthorId'>,
    readonly presidentDeSeance: {
      firstName: string;
      fonctionAuCsm: UserFonctionAuCsmEnum | null;
      gender: GenderEnum;
      id: Id<'PresidentDeSeanceId'>;
      lastName: string;
      titre: string | null;
    },
    readonly date: Date,
    readonly sessionMeetingDate: Date,
    readonly nominationFiles: readonly OrdreDuJourNominationFile[],
  ) {}
}

export class OrdreDuJourDeleted {
  constructor(readonly ordreDuJourId: Id<'OrdreDuJourId'>) {}
}

export class OrdreDuJourDraftOpened {
  constructor(
    readonly ordreDuJourId: Id<'OrdreDuJourId'>,
    readonly authorId: string | null,
  ) {}
}

export class OrdreDuJourDraftEdited {
  constructor(
    readonly ordreDuJourId: Id<'OrdreDuJourId'>,
    readonly authorId: string,
  ) {}
}

export class OrdreDuJourDraftUpdatedBySystem {
  constructor(
    readonly ordreDuJourId: Id<'OrdreDuJourId'>,
    readonly cause: DocSystemUpdateCause,
  ) {}
}

export class OrdreDuJourValidated {
  constructor(
    readonly ordreDuJourId: Id<'OrdreDuJourId'>,
    readonly validatedAt: Date,
    readonly validatedBy: Id<'AuthorId'>,
  ) {}
}

export class OrdreDuJourDraftDiscarded {
  constructor(readonly ordreDuJourId: Id<'OrdreDuJourId'>) {}
}

export class OrdreDuJourMetadataUpdated {
  constructor(
    readonly ordreDuJourId: Id<'OrdreDuJourId'>,
    readonly authorId: Id<'AuthorId'>,
    readonly update: Extract<OrdreDuJourMetadataDiff, { hasAny: true }>['metadata'],
  ) {}
}

export class OrdreDuJourFilesUpdated {
  constructor(
    readonly ordreDuJourId: Id<'OrdreDuJourId'>,
    readonly authorId: Id<'AuthorId'>,
    readonly sessionId: Id<'SessionId'>,
    readonly update: Pick<Extract<OrdreDuJourFilesDiff, { hasAny: true }>, 'added' | 'removed'>,
  ) {}
}

export class OrdreDuJourFilesRapporteursUpdated {
  constructor(
    readonly ordreDuJourId: Id<'OrdreDuJourId'>,
    readonly files: readonly {
      /** the block written by hand keeps its text but no longer names who reports */
      isOutdated: boolean;
      nominationFileId: string;
      rapporteurs: readonly NamedMembre[];
    }[],
    /** the stored document reads differently and is rendered again */
    readonly changesDocument: boolean,
  ) {}
}

/** the signature reads the name of today of the président de séance: the document is rendered again */
export class OrdreDuJourPresidentDeSeanceRenamed {
  constructor(
    readonly ordreDuJourId: Id<'OrdreDuJourId'>,
    readonly firstName: string,
    readonly lastName: string,
  ) {}
}

export class OrdreDuJourFileBlockEdited {
  constructor(
    readonly ordreDuJourId: Id<'OrdreDuJourId'>,
    readonly nominationFileId: string,
    readonly html: string,
    readonly outdated: boolean,
    readonly authorId: string,
  ) {}
}

export class OrdreDuJourFileBlockReset {
  constructor(
    readonly ordreDuJourId: Id<'OrdreDuJourId'>,
    readonly nominationFileId: string,
  ) {}
}

export type OrdreDuJourEvent =
  | OrdreDuJourCreated
  | OrdreDuJourMetadataUpdated
  | OrdreDuJourFilesUpdated
  | OrdreDuJourDeleted
  | OrdreDuJourDraftOpened
  | OrdreDuJourDraftEdited
  | OrdreDuJourDraftUpdatedBySystem
  | OrdreDuJourValidated
  | OrdreDuJourDraftDiscarded
  | OrdreDuJourFileBlockEdited
  | OrdreDuJourFileBlockReset
  | OrdreDuJourFilesRapporteursUpdated
  | OrdreDuJourPresidentDeSeanceRenamed;

export class EmptyOrdreDuJour extends Error {}

export class OrdreDuJourAlreadyValidated extends Error {}
export class OrdreDuJourDocumentNotStored extends Error {}

export class OrdreDuJourWithoutValidatedVersion extends Error {}
export class OrdreDuJourDraftChangedByTheApplication extends Error {}

export class UnknownOrdreDuJourFileBlock extends Error {}

export class OrdreDuJourFilesAlreadyReported extends Error {
  constructor(readonly fileIds: readonly string[]) {
    super();
  }
}

export class OrdreDuJourFilesOutsideSession extends Error {
  constructor(readonly fileIds: readonly string[]) {
    super();
  }
}

/**
 * false when only the names behind a block written by hand changed: the ordre du jour reads the same.
 * TODO: see changesDocument in OfficialReport, which tells a renaming apart the same way
 */
function changesDocument(diff: Extract<OrdreDuJourFilesRapporteursDiff, { hasAny: true }>): boolean {
  return diff.updated.some((file) => file.whoChanged || !file.isManuallyEdited);
}

export class OrdreDuJour {
  readonly #messages: OrdreDuJourEvent[] = [];
  #actorId: string | null;
  #isDocumentStored: boolean;
  #isValidated: boolean;

  private constructor(
    readonly id: Id<'OrdreDuJourId'>,
    readonly sessionId: Id<'SessionId'>,
    readonly officialReportId: Id<'OfficialReportId'> | null,
    actorId: string | null,
    isDocumentStored: boolean,
    isValidated: boolean,
    private readonly snapshot?: OrdreDuJourSnapshot,
    private readonly currentNames: CurrentNames = NO_CURRENT_NAMES,
    private readonly currentPresidentDeSeance: OrdreDuJourPresidentDeSeanceName | null = null,
  ) {
    this.#actorId = actorId;
    this.#isDocumentStored = isDocumentStored;
    this.#isValidated = isValidated;
  }

  get messages(): readonly OrdreDuJourEvent[] {
    return this.#messages;
  }

  static from(props: {
    /** whoever is acting on the ordre du jour: the draft a change opens is theirs, not the previous author's */
    actorId?: string | null;
    /** how its rapporteurs are printed today: a draft opened on the validated ordre du jour starts from these names */
    currentNames?: CurrentNames;
    /**
     * how its président de séance is named today, for a draft opened on the validated ordre du jour to sign with it.
     * TODO: see FON-805, for the official report to follow the name of its président de séance the same way
     */
    currentPresidentDeSeance?: OrdreDuJourPresidentDeSeanceName | null;
    id: Id<'OrdreDuJourId'>;
    isDocumentStored?: boolean;
    isValidated?: boolean;
    officialReportId: Id<'OfficialReportId'> | null;
    sessionId: Id<'SessionId'>;
    snapshot?: OrdreDuJourSnapshot;
  }): OrdreDuJour {
    return new OrdreDuJour(
      props.id,
      props.sessionId,
      props.officialReportId,
      props.actorId ?? null,
      props.isDocumentStored ?? false,
      props.isValidated ?? false,
      props.snapshot,
      props.currentNames,
      props.currentPresidentDeSeance,
    );
  }

  /** a validated version never changes: editing it forks the draft everything is then written into */
  private openDraft(systemCause?: DocSystemUpdateCause): void {
    if (this.#isValidated) {
      this.#messages.push(new OrdreDuJourDraftOpened(this.id, this.#actorId));
      this.#isValidated = false;
      this.followCurrentNames();
    } else if (this.#actorId) {
      this.#messages.push(new OrdreDuJourDraftEdited(this.id, this.#actorId));
    }

    if (!this.#actorId) {
      const cause = assertIsDefined(systemCause, 'the application updates a draft for a reason');
      this.#messages.push(new OrdreDuJourDraftUpdatedBySystem(this.id, cause));
    }
  }

  validate(command: { at: Date; authorId: string }): void {
    if (!canValidateDocument({ isValidated: this.#isValidated })) throw new OrdreDuJourAlreadyValidated();
    if (!this.#isDocumentStored) throw new OrdreDuJourDocumentNotStored();

    this.#messages.push(new OrdreDuJourValidated(this.id, command.at, makeId('AuthorId', command.authorId)));
    this.#isValidated = true;
  }

  discardDraft(command: DraftChanges & { hasValidatedVersion: boolean }): void {
    if (this.#isValidated) return;
    if (!command.hasValidatedVersion) throw new OrdreDuJourWithoutValidatedVersion();
    if (!canDiscardDraft(command)) throw new OrdreDuJourDraftChangedByTheApplication();

    this.#messages.push(new OrdreDuJourDraftDiscarded(this.id));
    this.#isValidated = true;
  }

  updateMetadata(command: {
    authorId: string;
    date: DateOnly;
    presidentDeSeanceId: string;
    sessionMeetingDate: DateOnly;
  }): OrdreDuJourMetadataDiff {
    const diff = assertIsDefined(this.snapshot).diffMetadata(command);
    if (diff.hasAny) {
      this.openDraft();
      this.#messages.push(
        new OrdreDuJourMetadataUpdated(this.id, makeId('AuthorId', command.authorId), diff.metadata),
      );
    }

    return diff;
  }

  updateFiles(command: {
    actedNominationFileIds: ReadonlySet<string>;
    authorId: string;
    nominationFileIds: Set<string>;
    /** the requested files the ordre du jour's session holds: a file kept from before may have left it since */
    sessionNominationFileIds: ReadonlySet<string>;
  }): OrdreDuJourFilesDiff {
    if (command.nominationFileIds.size === 0) throw new EmptyOrdreDuJour();

    const diff = assertIsDefined(this.snapshot).diffFiles({
      fileIds: new Set(command.nominationFileIds),
    });

    if (!diff.hasAny) return diff;

    const outsideSession = diff.added.filter((id) => !command.sessionNominationFileIds.has(id));
    if (outsideSession.length > 0) throw new OrdreDuJourFilesOutsideSession(outsideSession);

    const alreadyPresented = diff.added.filter((nominationFileId) =>
      command.actedNominationFileIds.has(nominationFileId),
    );
    if (alreadyPresented.length > 0) throw new OrdreDuJourFilesAlreadyReported(alreadyPresented);

    this.openDraft();
    this.#messages.push(
      new OrdreDuJourFilesUpdated(this.id, makeId('AuthorId', command.authorId), this.sessionId, diff),
    );

    return diff;
  }

  /**
   * a validated ordre du jour was sent as it reads: only a change of who reports opens a draft. In a draft, a
   * new name tells the reader only when a block shows it, so a draft changed out of sight stays theirs.
   */
  updateFilesRapporteurs(command: {
    nominationFiles: readonly { id: string; rapporteurs: readonly NamedMembre[] }[];
  }): void {
    const diff = assertIsDefined(this.snapshot).diffRapporteurs(command);
    if (!diff.hasAny) return;

    const whoChanged = diff.updated.some((file) => file.whoChanged);
    if (this.#isValidated && !whoChanged) return;

    if (whoChanged) this.openDraft('RAPPORTEURS');
    else if (changesDocument(diff)) this.openDraft('DESIGNATION');

    this.pushRapporteursUpdated(diff);
  }

  /** a validated ordre du jour keeps the name it was sent with: only a draft signs with the new name of the président de séance */
  followPresidentDeSeanceName(presidentDeSeance: OrdreDuJourPresidentDeSeanceName): void {
    if (this.#isValidated || !assertIsDefined(this.snapshot).isPresidentDeSeanceRenamed(presidentDeSeance))
      return;

    this.openDraft('DESIGNATION');
    this.pushPresidentDeSeanceRenamed(presidentDeSeance);
  }

  /** a draft opened on the validated ordre du jour names its membres as they are today, a change nobody made */
  private followCurrentNames(): void {
    const diff = this.snapshot?.diffNames(this.currentNames);
    if (diff?.hasAny) this.pushRapporteursUpdated(diff);

    const presidentDeSeance = this.currentPresidentDeSeance;
    if (presidentDeSeance && this.snapshot?.isPresidentDeSeanceRenamed(presidentDeSeance))
      this.pushPresidentDeSeanceRenamed(presidentDeSeance);
  }

  private pushPresidentDeSeanceRenamed(presidentDeSeance: OrdreDuJourPresidentDeSeanceName): void {
    this.#messages.push(
      new OrdreDuJourPresidentDeSeanceRenamed(
        this.id,
        presidentDeSeance.firstName,
        presidentDeSeance.lastName,
      ),
    );
  }

  private pushRapporteursUpdated(diff: Extract<OrdreDuJourFilesRapporteursDiff, { hasAny: true }>): void {
    this.#messages.push(
      new OrdreDuJourFilesRapporteursUpdated(
        this.id,
        diff.updated.map(({ isManuallyEdited, nominationFileId, rapporteurs, whoChanged }) => ({
          isOutdated: isManuallyEdited && whoChanged,
          nominationFileId,
          rapporteurs,
        })),
        changesDocument(diff),
      ),
    );
  }

  delete(): void {
    this.#messages.push(new OrdreDuJourDeleted(this.id));
  }

  editFileBlock(command: { authorId: string; fileId: bigint; html: string; outdated: boolean }): void {
    const nominationFileId = this.blockProposition(command);

    this.openDraft();
    this.#messages.push(
      new OrdreDuJourFileBlockEdited(
        this.id,
        nominationFileId,
        command.html,
        command.outdated,
        command.authorId,
      ),
    );
  }

  resetFileBlock(command: { fileId: bigint }): void {
    const nominationFileId = this.blockProposition(command);

    this.openDraft();
    this.#messages.push(new OrdreDuJourFileBlockReset(this.id, nominationFileId));
  }

  private blockProposition(command: { fileId: bigint }): string {
    const nominationFileId = assertIsDefined(this.snapshot).nominationFileIdOf(command.fileId);
    if (!nominationFileId) throw new UnknownOrdreDuJourFileBlock();

    return nominationFileId;
  }

  static create(props: {
    actedNominationFileIds: ReadonlySet<string>;
    authorId: string;
    date: DateOnly;
    /** the requested files: nominationFiles holds only those of the session */
    nominationFileIds: ReadonlySet<string>;
    nominationFiles: readonly OrdreDuJourNominationFile[];
    presidentDeSeance: {
      firstName: string;
      fonctionAuCsm: UserFonctionAuCsmEnum | null;
      gender: GenderEnum;
      id: string;
      lastName: string;
      titre: string | null;
    };
    sessionId: string;
    sessionMeetingDate: DateOnly;
    sessionNominationFileIds: ReadonlySet<string>;
  }): OrdreDuJour {
    const outsideSession = [...props.nominationFileIds].filter(
      (id) => !props.sessionNominationFileIds.has(id),
    );
    if (outsideSession.length > 0) throw new OrdreDuJourFilesOutsideSession(outsideSession);

    if (props.nominationFiles.length === 0) throw new EmptyOrdreDuJour();

    const alreadyPresented = props.nominationFiles.flatMap(({ id }) =>
      props.actedNominationFileIds.has(id) ? [id] : [],
    );
    if (alreadyPresented.length > 0) throw new OrdreDuJourFilesAlreadyReported(alreadyPresented);

    const ordreDuJour = OrdreDuJour.from({
      id: makeId('OrdreDuJourId'),
      officialReportId: null,
      sessionId: makeId('SessionId', props.sessionId),
    });

    ordreDuJour.#messages.push(
      new OrdreDuJourCreated(
        ordreDuJour.id,
        makeId('SessionId', props.sessionId),
        makeId('AuthorId', props.authorId),
        { ...props.presidentDeSeance, id: makeId('PresidentDeSeanceId', props.presidentDeSeance.id) },
        props.date.toDate(),
        props.sessionMeetingDate.toDate(),
        props.nominationFiles,
      ),
    );

    return ordreDuJour;
  }
}
