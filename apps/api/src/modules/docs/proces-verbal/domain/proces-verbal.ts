import { makeId, type Id } from '../../../../utils/id';
import { assertIsDefined } from '../../../../utils/is-defined';
import type { FormationEnum } from '../../../shared/formation.enum';
import { type DocNominationFileOutcomeEnum } from '../../shared/domain/doc-nomination-file-outcome';
import {
  CAUSES_EACH_DRAFT_FOLLOWS,
  type DocSystemUpdateCause,
} from '../../shared/domain/doc-system-update-cause';
import { canDiscardDraft, canValidateDocument } from '../../shared/domain/document.policies';
import { type DraftChanges } from '../../shared/domain/draft-changes-by';
import { type CurrentNames, NO_CURRENT_NAMES } from '../../shared/domain/named-membre';

import {
  InvalidateProcesVerbalCommand,
  type ProcesVerbalNoteStatus,
  ProcesVerbalSnapshotDiff,
  UpdateProcesVerbalCommand,
} from './proces-verbal-types';
import { PlainProcesVerbalSnapshot, ProcesVerbalSnapshot } from './snapshot/proces-verbal-snapshot';
import { type ProcesVerbalSnapshotFile } from './snapshot/proces-verbal-snapshot-file';
import { ProcesVerbalSnapshotMeta } from './snapshot/proces-verbal-snapshot-meta';

export class ProcesVerbalCreated {
  constructor(
    readonly id: Id<'ProcesVerbalId'>,
    readonly authorId: string,
    readonly snapshot: ProcesVerbalSnapshot,
  ) {}
}

export class ProcesVerbalUpdated {
  constructor(
    readonly id: Id<'ProcesVerbalId'>,
    readonly authorId: string,
    readonly snapshot: ProcesVerbalSnapshotMeta,
    readonly diff: ProcesVerbalSnapshotDiff,
  ) {}
}

export class ProcesVerbalDeleted {
  constructor(readonly procesVerbalId: Id<'ProcesVerbalId'>) {}
}

export class ProcesVerbalIntroEdited {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly html: string,
    readonly outdated: boolean,
  ) {}
}

export class ProcesVerbalIntroReset {
  constructor(readonly procesVerbalId: Id<'ProcesVerbalId'>) {}
}

export class ProcesVerbalConclusionEdited {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly html: string,
    readonly outdated: boolean,
  ) {}
}

export class ProcesVerbalConclusionReset {
  constructor(readonly procesVerbalId: Id<'ProcesVerbalId'>) {}
}

export class ProcesVerbalFileReset {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly nominationFileId: string,
  ) {}
}

export class ProcesVerbalFileNoteEdited {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly nominationFileId: string,
    readonly html: string,
    readonly authorId: string,
  ) {}
}

export class ProcesVerbalFileNoteDeleted {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly nominationFileId: string,
    readonly status: Exclude<ProcesVerbalNoteStatus, 'EDITED'>,
  ) {}
}

/** the slot goes back to the sentence the déport gives */
export class ProcesVerbalFileNoteReset {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly nominationFileId: string,
  ) {}
}

export class ProcesVerbalSectionTitleEdited {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly outcome: DocNominationFileOutcomeEnum,
    readonly text: string,
  ) {}
}

export class ProcesVerbalSectionTitleReset {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly outcome: DocNominationFileOutcomeEnum,
  ) {}
}

export class ProcesVerbalSectionIntroEdited {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly outcome: DocNominationFileOutcomeEnum,
    readonly html: string,
  ) {}
}

export class ProcesVerbalSectionIntroReset {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly outcome: DocNominationFileOutcomeEnum,
  ) {}
}

export class ProcesVerbalValidated {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly validatedAt: Date,
    readonly validatedBy: Id<'AuthorId'>,
  ) {}
}

export class ProcesVerbalInvalidated {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly diff: ProcesVerbalSnapshotDiff,
    /** the stored document reads differently and is rendered again */
    readonly changesDocument: boolean,
  ) {}
}

export class ProcesVerbalDraftOpened {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly authorId: string | null,
  ) {}
}

export class ProcesVerbalDraftUpdatedBySystem {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly cause: DocSystemUpdateCause,
  ) {}
}

export class ProcesVerbalUpdateSkipped {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly cause: DocSystemUpdateCause,
  ) {}
}

/** what was skipped no longer differs from what the validated version prints */
export class ProcesVerbalSkippedUpdateSettled {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly cause: DocSystemUpdateCause,
  ) {}
}

export class ProcesVerbalDraftEdited {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly authorId: string,
  ) {}
}

export class ProcesVerbalDraftDiscarded {
  constructor(readonly procesVerbalId: Id<'ProcesVerbalId'>) {}
}

export type ProcesVerbalEvent =
  | ProcesVerbalCreated
  | ProcesVerbalUpdated
  | ProcesVerbalDeleted
  | ProcesVerbalIntroEdited
  | ProcesVerbalIntroReset
  | ProcesVerbalConclusionEdited
  | ProcesVerbalConclusionReset
  | ProcesVerbalFileReset
  | ProcesVerbalFileNoteEdited
  | ProcesVerbalFileNoteDeleted
  | ProcesVerbalFileNoteReset
  | ProcesVerbalSectionTitleEdited
  | ProcesVerbalSectionTitleReset
  | ProcesVerbalSectionIntroEdited
  | ProcesVerbalSectionIntroReset
  | ProcesVerbalValidated
  | ProcesVerbalInvalidated
  | ProcesVerbalDraftOpened
  | ProcesVerbalDraftEdited
  | ProcesVerbalDraftUpdatedBySystem
  | ProcesVerbalUpdateSkipped
  | ProcesVerbalSkippedUpdateSettled
  | ProcesVerbalDraftDiscarded;

const INVALIDATION_CAUSES = {
  MembreRenamed: 'DESIGNATION',
  NominationFilesDeportsUpdated: 'DEPORT',
  NominationFilesOutcomeUpdated: 'OUTCOME',
  NominationFilesRapporteursUpdated: 'RAPPORTEURS',
  OrdreDuJourDateUpdated: 'ORDRE_DU_JOUR_DATE',
  OrdreDuJourNominationFilesUpdated: 'ORDRE_DU_JOUR_PROPOSITIONS',
  SessionDateUpdated: 'SESSION_DATE',
} as const satisfies Record<
  Exclude<InvalidateProcesVerbalCommand['type'], 'OrdreDuJourFileBlockEdited'>,
  DocSystemUpdateCause
>;

/**
 * false when only the names behind a text written by hand, or behind a removed mention, changed: the page reads the same.
 * TODO: see changesDocument in OrdreDuJour, which tells a renaming apart the same way
 */
function changesDocument(diff: ProcesVerbalSnapshotDiff): boolean {
  return (
    diff.intro !== 'NOOP' ||
    diff.conclusion !== 'NOOP' ||
    diff.files.some(
      (file) =>
        file.action !== 'noop' &&
        file.action !== 'rename' &&
        !(file.action === 'updateDeports' && file.note === 'keep'),
    )
  );
}

export class ProcesVerbalDocumentNotStored extends Error {}

export class ProcesVerbalAlreadyValidated extends Error {}

export class ProcesVerbalWithoutValidatedVersion extends Error {}
export class ProcesVerbalDraftChangedByTheApplication extends Error {}

export class ProcesVerbalFileNotHeld extends Error {}

type ProcesVerbalState = { isDocumentStored: boolean; isValidated: boolean };

/** whoever is acting on the procès-verbal: the draft a change opens is theirs, not the previous author's */
type ProcesVerbalActor = { actorId?: string | null };

export class ProcesVerbal {
  readonly #messages: ProcesVerbalEvent[] = [];
  get messages(): readonly ProcesVerbalEvent[] {
    return this.#messages;
  }

  get recordedMembreIds(): string[] {
    const { presidentDeSeance, membres } = this.snapshot.meta;
    return [...(presidentDeSeance.id ? [presidentDeSeance.id] : []), ...membres.map(({ id }) => id)];
  }

  get formation(): FormationEnum {
    return this.snapshot.meta.ordreDuJour.formation;
  }

  private constructor(
    readonly id: Id<'ProcesVerbalId'>,
    readonly snapshot: ProcesVerbalSnapshot,
    private readonly state: ProcesVerbalState,
    private readonly actorId: string | null = null,
    private readonly currentNames: CurrentNames = NO_CURRENT_NAMES,
  ) {}

  static from(
    props: {
      /** how its membres are printed today: a draft opened on the validated procès-verbal starts from these names */
      currentNames?: CurrentNames;
      id: Id<'ProcesVerbalId'>;
      snapshot: ProcesVerbalSnapshot;
    } & ProcesVerbalActor &
      ProcesVerbalState,
  ) {
    return new ProcesVerbal(
      props.id,
      props.snapshot,
      { isDocumentStored: props.isDocumentStored, isValidated: props.isValidated },
      props.actorId ?? null,
      props.currentNames,
    );
  }

  static create(command: {
    authorId: string;
    snapshot: Omit<PlainProcesVerbalSnapshot, 'files' | 'manuallyEditedPart'>;
  }): ProcesVerbal {
    const procesVerbal = new ProcesVerbal(
      makeId('ProcesVerbalId'),
      ProcesVerbalSnapshot.from({
        ...command.snapshot,
        files: new Map(),
        manuallyEditedPart: { conclusion: false, intro: false },
      }),
      { isDocumentStored: false, isValidated: false },
    );

    procesVerbal.#messages.push(
      new ProcesVerbalCreated(procesVerbal.id, command.authorId, procesVerbal.snapshot),
    );

    return procesVerbal;
  }

  /** a validated version never changes: editing it forks the draft everything is then written into */
  private openDraft(systemCause?: DocSystemUpdateCause): void {
    if (this.state.isValidated) {
      this.#messages.push(new ProcesVerbalDraftOpened(this.id, this.actorId));
      this.state.isValidated = false;
      this.followCurrentNames();
    } else if (this.actorId) {
      this.#messages.push(new ProcesVerbalDraftEdited(this.id, this.actorId));
    }

    if (!this.actorId) {
      const cause = assertIsDefined(systemCause, 'the application updates a draft for a reason');
      this.#messages.push(new ProcesVerbalDraftUpdatedBySystem(this.id, cause));
    }
  }

  /**
   * a draft opened on the validated procès-verbal names its membres as they are today, a change nobody made: a
   * text written by hand is flagged as a renaming flags it in a draft
   */
  private followCurrentNames(): void {
    const diff = this.snapshot.diffNames(this.currentNames);
    if (diff.hasAny) this.#messages.push(new ProcesVerbalInvalidated(this.id, diff, changesDocument(diff)));
  }

  validate(command: { at: Date; authorId: string }): void {
    if (!canValidateDocument({ isValidated: this.state.isValidated }))
      throw new ProcesVerbalAlreadyValidated();
    if (!this.state.isDocumentStored) throw new ProcesVerbalDocumentNotStored();

    this.#messages.push(new ProcesVerbalValidated(this.id, command.at, makeId('AuthorId', command.authorId)));
    this.state.isValidated = true;
  }

  discardDraft(command: DraftChanges & { hasValidatedVersion: boolean }): void {
    if (this.state.isValidated) return;
    if (!command.hasValidatedVersion) throw new ProcesVerbalWithoutValidatedVersion();
    if (!canDiscardDraft(command)) throw new ProcesVerbalDraftChangedByTheApplication();

    this.#messages.push(new ProcesVerbalDraftDiscarded(this.id));
    this.state.isValidated = true;
  }

  invalidate(command: InvalidateProcesVerbalCommand): void {
    // a date is told only while it differs from the one the validated version prints: coming back to it
    // settles the change, a draft open on that version or not
    if (
      (command.type === 'OrdreDuJourDateUpdated' || command.type === 'SessionDateUpdated') &&
      this.snapshot.printsDateOf(command.type)
    ) {
      this.#messages.push(new ProcesVerbalSkippedUpdateSettled(this.id, INVALIDATION_CAUSES[command.type]));
    }

    if (this.state.isValidated) return this.skipUpdate(command);

    // the procès-verbal follows the ordre du jour's sentence on its own: the reader was never asked to choose
    if (command.type === 'OrdreDuJourFileBlockEdited') {
      if (!this.snapshot.holdsFile(command.payload.nominationFileId)) return;

      this.openDraft('ORDRE_DU_JOUR_TEXT');
      this.#messages.push(new ProcesVerbalFileReset(this.id, command.payload.nominationFileId));
      return;
    }

    const diff = this.snapshot.invalidate(command);
    // the draft prints its président de séance, secrétaire de séance and membres present under their name of today
    const reprinted =
      command.type === 'MembreRenamed' &&
      command.payload.change === 'NAME' &&
      this.snapshot.meta.prints(command.payload.userId);
    if (!diff.hasAny && !reprinted) return;

    // a change the draft does not show leaves it the reader's, and so discardable
    const changed = reprinted || changesDocument(diff);
    if (changed) this.openDraft(INVALIDATION_CAUSES[command.type]);
    this.#messages.push(new ProcesVerbalInvalidated(this.id, diff, changed));
  }

  /** a validated procès-verbal tells its meeting as it was held: the application only says what changed since */
  private skipUpdate(command: InvalidateProcesVerbalCommand): void {
    if (command.type === 'OrdreDuJourFileBlockEdited') {
      if (this.snapshot.holdsFile(command.payload.nominationFileId)) {
        this.#messages.push(new ProcesVerbalUpdateSkipped(this.id, 'ORDRE_DU_JOUR_TEXT'));
      }
      return;
    }

    // a membre renamed after the meeting does not make what it reports wrong
    const cause = INVALIDATION_CAUSES[command.type];
    if (CAUSES_EACH_DRAFT_FOLLOWS.has(cause)) return;

    if (this.snapshot.changedSince(command)) {
      this.#messages.push(new ProcesVerbalUpdateSkipped(this.id, cause));
    }
  }

  update(command: UpdateProcesVerbalCommand): void {
    const { changed, diff, next } = this.snapshot.update({
      ...command.procesVerbal,
      membres: command.procesVerbal.membres.keepingRecorded(this.snapshot.meta.membres),
    });
    if (!changed) return;

    this.openDraft();
    if (diff.hasAny) this.#messages.push(new ProcesVerbalInvalidated(this.id, diff, changesDocument(diff)));
    this.#messages.push(new ProcesVerbalUpdated(this.id, command.authorId, next, diff));
  }

  delete(): void {
    this.#messages.push(new ProcesVerbalDeleted(this.id));
  }

  editIntro(command: { html: string; outdated: boolean }): void {
    this.openDraft();
    this.#messages.push(new ProcesVerbalIntroEdited(this.id, command.html, command.outdated));
  }

  resetIntro(): void {
    this.openDraft();
    this.#messages.push(new ProcesVerbalIntroReset(this.id));
  }

  editConclusion(command: { html: string; outdated: boolean }): void {
    this.openDraft();
    this.#messages.push(new ProcesVerbalConclusionEdited(this.id, command.html, command.outdated));
  }

  resetConclusion(): void {
    this.openDraft();
    this.#messages.push(new ProcesVerbalConclusionReset(this.id));
  }

  resetFile(command: { nominationFileId: string }): void {
    this.openDraft();
    this.#messages.push(new ProcesVerbalFileReset(this.id, command.nominationFileId));
  }

  /** writing the text the slot already reads keeps it, and settles a déport changed since */
  editFileNote(command: { authorId: string; html: string; nominationFileId: string }): void {
    if (this.heldFile(command).readsNote(command.html)) return;

    this.openDraft();
    this.#messages.push(
      new ProcesVerbalFileNoteEdited(this.id, command.nominationFileId, command.html, command.authorId),
    );
  }

  /** the mention leaves the procès-verbal only: the membres stay déporté on the file */
  deleteFileNote(command: { nominationFileId: string }): void {
    const status = this.heldFile(command).noteStatusOnRemoval();
    if (!status) return;

    this.openDraft();
    this.#messages.push(new ProcesVerbalFileNoteDeleted(this.id, command.nominationFileId, status));
  }

  resetFileNote(command: { nominationFileId: string }): void {
    if (this.heldFile(command).isNoteGenerated()) return;

    this.openDraft();
    this.#messages.push(new ProcesVerbalFileNoteReset(this.id, command.nominationFileId));
  }

  private heldFile(command: { nominationFileId: string }): ProcesVerbalSnapshotFile {
    const file = this.snapshot.fileOf(command.nominationFileId);
    if (!file) throw new ProcesVerbalFileNotHeld();

    return file;
  }

  editSectionTitle(command: { outcome: DocNominationFileOutcomeEnum; text: string }): void {
    this.openDraft();
    this.#messages.push(new ProcesVerbalSectionTitleEdited(this.id, command.outcome, command.text));
  }

  resetSectionTitle(command: { outcome: DocNominationFileOutcomeEnum }): void {
    this.openDraft();
    this.#messages.push(new ProcesVerbalSectionTitleReset(this.id, command.outcome));
  }

  editSectionIntro(command: { html: string; outcome: DocNominationFileOutcomeEnum }): void {
    this.openDraft();
    this.#messages.push(new ProcesVerbalSectionIntroEdited(this.id, command.outcome, command.html));
  }

  resetSectionIntro(command: { outcome: DocNominationFileOutcomeEnum }): void {
    this.openDraft();
    this.#messages.push(new ProcesVerbalSectionIntroReset(this.id, command.outcome));
  }
}
