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
  InvalidateOfficialReportCommand,
  type OfficialReportNoteStatus,
  OfficialReportSnapshotDiff,
  UpdateOfficialReportCommand,
} from './official-report-types';
import { OfficialReportSnapshot, PlainOfficialReportSnapshot } from './snapshot/official-report-snapshot';
import { type OfficialReportSnapshotFile } from './snapshot/official-report-snapshot-file';
import { OfficialReportSnapshotMeta } from './snapshot/official-report-snapshot-meta';

export class OfficialReportCreated {
  constructor(
    readonly id: Id<'OfficialReportId'>,
    readonly authorId: string,
    readonly snapshot: OfficialReportSnapshot,
  ) {}
}

export class OfficialReportUpdated {
  constructor(
    readonly id: Id<'OfficialReportId'>,
    readonly authorId: string,
    readonly snapshot: OfficialReportSnapshotMeta,
    readonly diff: OfficialReportSnapshotDiff,
  ) {}
}

export class OfficialReportDeleted {
  constructor(readonly officialReportId: Id<'OfficialReportId'>) {}
}

export class OfficialReportIntroEdited {
  constructor(
    readonly officialReportId: Id<'OfficialReportId'>,
    readonly html: string,
    readonly outdated: boolean,
  ) {}
}

export class OfficialReportIntroReset {
  constructor(readonly officialReportId: Id<'OfficialReportId'>) {}
}

export class OfficialReportConclusionEdited {
  constructor(
    readonly officialReportId: Id<'OfficialReportId'>,
    readonly html: string,
    readonly outdated: boolean,
  ) {}
}

export class OfficialReportConclusionReset {
  constructor(readonly officialReportId: Id<'OfficialReportId'>) {}
}

export class OfficialReportFileReset {
  constructor(
    readonly officialReportId: Id<'OfficialReportId'>,
    readonly nominationFileId: string,
  ) {}
}

export class OfficialReportFileNoteEdited {
  constructor(
    readonly officialReportId: Id<'OfficialReportId'>,
    readonly nominationFileId: string,
    readonly html: string,
    readonly authorId: string,
  ) {}
}

export class OfficialReportFileNoteDeleted {
  constructor(
    readonly officialReportId: Id<'OfficialReportId'>,
    readonly nominationFileId: string,
    readonly status: Exclude<OfficialReportNoteStatus, 'EDITED'>,
  ) {}
}

/** the slot goes back to the sentence the déport gives */
export class OfficialReportFileNoteReset {
  constructor(
    readonly officialReportId: Id<'OfficialReportId'>,
    readonly nominationFileId: string,
  ) {}
}

export class OfficialReportSectionTitleEdited {
  constructor(
    readonly officialReportId: Id<'OfficialReportId'>,
    readonly outcome: DocNominationFileOutcomeEnum,
    readonly text: string,
  ) {}
}

export class OfficialReportSectionTitleReset {
  constructor(
    readonly officialReportId: Id<'OfficialReportId'>,
    readonly outcome: DocNominationFileOutcomeEnum,
  ) {}
}

export class OfficialReportSectionIntroEdited {
  constructor(
    readonly officialReportId: Id<'OfficialReportId'>,
    readonly outcome: DocNominationFileOutcomeEnum,
    readonly html: string,
  ) {}
}

export class OfficialReportSectionIntroReset {
  constructor(
    readonly officialReportId: Id<'OfficialReportId'>,
    readonly outcome: DocNominationFileOutcomeEnum,
  ) {}
}

export class OfficialReportValidated {
  constructor(
    readonly officialReportId: Id<'OfficialReportId'>,
    readonly validatedAt: Date,
    readonly validatedBy: Id<'AuthorId'>,
  ) {}
}

export class OfficialReportInvalidated {
  constructor(
    readonly officialReportId: Id<'OfficialReportId'>,
    readonly diff: OfficialReportSnapshotDiff,
    /** the stored document reads differently and is rendered again */
    readonly changesDocument: boolean,
  ) {}
}

export class OfficialReportDraftOpened {
  constructor(
    readonly officialReportId: Id<'OfficialReportId'>,
    readonly authorId: string | null,
  ) {}
}

export class OfficialReportDraftUpdatedBySystem {
  constructor(
    readonly officialReportId: Id<'OfficialReportId'>,
    readonly cause: DocSystemUpdateCause,
  ) {}
}

export class OfficialReportUpdateSkipped {
  constructor(
    readonly officialReportId: Id<'OfficialReportId'>,
    readonly cause: DocSystemUpdateCause,
  ) {}
}

/** what was skipped no longer differs from what the validated version prints */
export class OfficialReportSkippedUpdateSettled {
  constructor(
    readonly officialReportId: Id<'OfficialReportId'>,
    readonly cause: DocSystemUpdateCause,
  ) {}
}

export class OfficialReportDraftEdited {
  constructor(
    readonly officialReportId: Id<'OfficialReportId'>,
    readonly authorId: string,
  ) {}
}

export class OfficialReportDraftDiscarded {
  constructor(readonly officialReportId: Id<'OfficialReportId'>) {}
}

export type OfficialReportEvent =
  | OfficialReportCreated
  | OfficialReportUpdated
  | OfficialReportDeleted
  | OfficialReportIntroEdited
  | OfficialReportIntroReset
  | OfficialReportConclusionEdited
  | OfficialReportConclusionReset
  | OfficialReportFileReset
  | OfficialReportFileNoteEdited
  | OfficialReportFileNoteDeleted
  | OfficialReportFileNoteReset
  | OfficialReportSectionTitleEdited
  | OfficialReportSectionTitleReset
  | OfficialReportSectionIntroEdited
  | OfficialReportSectionIntroReset
  | OfficialReportValidated
  | OfficialReportInvalidated
  | OfficialReportDraftOpened
  | OfficialReportDraftEdited
  | OfficialReportDraftUpdatedBySystem
  | OfficialReportUpdateSkipped
  | OfficialReportSkippedUpdateSettled
  | OfficialReportDraftDiscarded;

const INVALIDATION_CAUSES = {
  MembreRenamed: 'DESIGNATION',
  NominationFilesDeportsUpdated: 'DEPORT',
  NominationFilesOutcomeUpdated: 'OUTCOME',
  NominationFilesRapporteursUpdated: 'RAPPORTEURS',
  OrdreDuJourDateUpdated: 'ORDRE_DU_JOUR_DATE',
  OrdreDuJourNominationFilesUpdated: 'ORDRE_DU_JOUR_PROPOSITIONS',
  SessionDateUpdated: 'SESSION_DATE',
} as const satisfies Record<
  Exclude<InvalidateOfficialReportCommand['type'], 'OrdreDuJourFileBlockEdited'>,
  DocSystemUpdateCause
>;

/**
 * false when only the names behind a text written by hand, or behind a removed mention, changed: the page reads the same.
 * TODO: see changesDocument in OrdreDuJour, which tells a renaming apart the same way
 */
function changesDocument(diff: OfficialReportSnapshotDiff): boolean {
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

export class OfficialReportDocumentNotStored extends Error {}

export class OfficialReportAlreadyValidated extends Error {}

export class OfficialReportWithoutValidatedVersion extends Error {}
export class OfficialReportDraftChangedByTheApplication extends Error {}

export class OfficialReportFileNotHeld extends Error {}

type OfficialReportState = { isDocumentStored: boolean; isValidated: boolean };

/** whoever is acting on the report: the draft a change opens is theirs, not the previous author's */
type OfficialReportActor = { actorId?: string | null };

export class OfficialReport {
  readonly #messages: OfficialReportEvent[] = [];
  get messages(): readonly OfficialReportEvent[] {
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
    readonly id: Id<'OfficialReportId'>,
    readonly snapshot: OfficialReportSnapshot,
    private readonly state: OfficialReportState,
    private readonly actorId: string | null = null,
    private readonly currentNames: CurrentNames = NO_CURRENT_NAMES,
  ) {}

  static from(
    props: {
      /** how its membres are printed today: a draft opened on the validated report starts from these names */
      currentNames?: CurrentNames;
      id: Id<'OfficialReportId'>;
      snapshot: OfficialReportSnapshot;
    } & OfficialReportActor &
      OfficialReportState,
  ) {
    return new OfficialReport(
      props.id,
      props.snapshot,
      { isDocumentStored: props.isDocumentStored, isValidated: props.isValidated },
      props.actorId ?? null,
      props.currentNames,
    );
  }

  static create(command: {
    authorId: string;
    snapshot: Omit<PlainOfficialReportSnapshot, 'files' | 'manuallyEditedPart'>;
  }): OfficialReport {
    const report = new OfficialReport(
      makeId('OfficialReportId'),
      OfficialReportSnapshot.from({
        ...command.snapshot,
        files: new Map(),
        manuallyEditedPart: { conclusion: false, intro: false },
      }),
      { isDocumentStored: false, isValidated: false },
    );

    report.#messages.push(new OfficialReportCreated(report.id, command.authorId, report.snapshot));

    return report;
  }

  /** a validated version never changes: editing it forks the draft everything is then written into */
  private openDraft(systemCause?: DocSystemUpdateCause): void {
    if (this.state.isValidated) {
      this.#messages.push(new OfficialReportDraftOpened(this.id, this.actorId));
      this.state.isValidated = false;
      this.followCurrentNames();
    } else if (this.actorId) {
      this.#messages.push(new OfficialReportDraftEdited(this.id, this.actorId));
    }

    if (!this.actorId) {
      const cause = assertIsDefined(systemCause, 'the application updates a draft for a reason');
      this.#messages.push(new OfficialReportDraftUpdatedBySystem(this.id, cause));
    }
  }

  /**
   * a draft opened on the validated report names its membres as they are today, a change nobody made: a
   * text written by hand is flagged as a renaming flags it in a draft
   */
  private followCurrentNames(): void {
    const diff = this.snapshot.diffNames(this.currentNames);
    if (diff.hasAny) this.#messages.push(new OfficialReportInvalidated(this.id, diff, changesDocument(diff)));
  }

  validate(command: { at: Date; authorId: string }): void {
    if (!canValidateDocument({ isValidated: this.state.isValidated }))
      throw new OfficialReportAlreadyValidated();
    if (!this.state.isDocumentStored) throw new OfficialReportDocumentNotStored();

    this.#messages.push(
      new OfficialReportValidated(this.id, command.at, makeId('AuthorId', command.authorId)),
    );
    this.state.isValidated = true;
  }

  discardDraft(command: DraftChanges & { hasValidatedVersion: boolean }): void {
    if (this.state.isValidated) return;
    if (!command.hasValidatedVersion) throw new OfficialReportWithoutValidatedVersion();
    if (!canDiscardDraft(command)) throw new OfficialReportDraftChangedByTheApplication();

    this.#messages.push(new OfficialReportDraftDiscarded(this.id));
    this.state.isValidated = true;
  }

  invalidate(command: InvalidateOfficialReportCommand): void {
    // a date is told only while it differs from the one the validated version prints: coming back to it
    // settles the change, a draft open on that version or not
    if (
      (command.type === 'OrdreDuJourDateUpdated' || command.type === 'SessionDateUpdated') &&
      this.snapshot.printsDateOf(command.type)
    ) {
      this.#messages.push(new OfficialReportSkippedUpdateSettled(this.id, INVALIDATION_CAUSES[command.type]));
    }

    if (this.state.isValidated) return this.skipUpdate(command);

    // the report follows the ordre du jour's sentence on its own: the reader was never asked to choose
    if (command.type === 'OrdreDuJourFileBlockEdited') {
      if (!this.snapshot.holdsFile(command.payload.nominationFileId)) return;

      this.openDraft('ORDRE_DU_JOUR_TEXT');
      this.#messages.push(new OfficialReportFileReset(this.id, command.payload.nominationFileId));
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
    this.#messages.push(new OfficialReportInvalidated(this.id, diff, changed));
  }

  /** a validated report tells its meeting as it was held: the application only says what changed since */
  private skipUpdate(command: InvalidateOfficialReportCommand): void {
    if (command.type === 'OrdreDuJourFileBlockEdited') {
      if (this.snapshot.holdsFile(command.payload.nominationFileId)) {
        this.#messages.push(new OfficialReportUpdateSkipped(this.id, 'ORDRE_DU_JOUR_TEXT'));
      }
      return;
    }

    // a membre renamed after the meeting does not make what it reports wrong
    const cause = INVALIDATION_CAUSES[command.type];
    if (CAUSES_EACH_DRAFT_FOLLOWS.has(cause)) return;

    if (this.snapshot.changedSince(command)) {
      this.#messages.push(new OfficialReportUpdateSkipped(this.id, cause));
    }
  }

  update(command: UpdateOfficialReportCommand): void {
    const { changed, diff, next } = this.snapshot.update({
      ...command.officialReport,
      membres: command.officialReport.membres.keepingRecorded(this.snapshot.meta.membres),
    });
    if (!changed) return;

    this.openDraft();
    if (diff.hasAny) this.#messages.push(new OfficialReportInvalidated(this.id, diff, changesDocument(diff)));
    this.#messages.push(new OfficialReportUpdated(this.id, command.authorId, next, diff));
  }

  delete(): void {
    this.#messages.push(new OfficialReportDeleted(this.id));
  }

  editIntro(command: { html: string; outdated: boolean }): void {
    this.openDraft();
    this.#messages.push(new OfficialReportIntroEdited(this.id, command.html, command.outdated));
  }

  resetIntro(): void {
    this.openDraft();
    this.#messages.push(new OfficialReportIntroReset(this.id));
  }

  editConclusion(command: { html: string; outdated: boolean }): void {
    this.openDraft();
    this.#messages.push(new OfficialReportConclusionEdited(this.id, command.html, command.outdated));
  }

  resetConclusion(): void {
    this.openDraft();
    this.#messages.push(new OfficialReportConclusionReset(this.id));
  }

  resetFile(command: { nominationFileId: string }): void {
    this.openDraft();
    this.#messages.push(new OfficialReportFileReset(this.id, command.nominationFileId));
  }

  /** writing the text the slot already reads keeps it, and settles a déport changed since */
  editFileNote(command: { authorId: string; html: string; nominationFileId: string }): void {
    if (this.heldFile(command).readsNote(command.html)) return;

    this.openDraft();
    this.#messages.push(
      new OfficialReportFileNoteEdited(this.id, command.nominationFileId, command.html, command.authorId),
    );
  }

  /** the mention leaves the report only: the membres stay déporté on the file */
  deleteFileNote(command: { nominationFileId: string }): void {
    const status = this.heldFile(command).noteStatusOnRemoval();
    if (!status) return;

    this.openDraft();
    this.#messages.push(new OfficialReportFileNoteDeleted(this.id, command.nominationFileId, status));
  }

  resetFileNote(command: { nominationFileId: string }): void {
    if (this.heldFile(command).isNoteGenerated()) return;

    this.openDraft();
    this.#messages.push(new OfficialReportFileNoteReset(this.id, command.nominationFileId));
  }

  private heldFile(command: { nominationFileId: string }): OfficialReportSnapshotFile {
    const file = this.snapshot.fileOf(command.nominationFileId);
    if (!file) throw new OfficialReportFileNotHeld();

    return file;
  }

  editSectionTitle(command: { outcome: DocNominationFileOutcomeEnum; text: string }): void {
    this.openDraft();
    this.#messages.push(new OfficialReportSectionTitleEdited(this.id, command.outcome, command.text));
  }

  resetSectionTitle(command: { outcome: DocNominationFileOutcomeEnum }): void {
    this.openDraft();
    this.#messages.push(new OfficialReportSectionTitleReset(this.id, command.outcome));
  }

  editSectionIntro(command: { html: string; outcome: DocNominationFileOutcomeEnum }): void {
    this.openDraft();
    this.#messages.push(new OfficialReportSectionIntroEdited(this.id, command.outcome, command.html));
  }

  resetSectionIntro(command: { outcome: DocNominationFileOutcomeEnum }): void {
    this.openDraft();
    this.#messages.push(new OfficialReportSectionIntroReset(this.id, command.outcome));
  }
}
