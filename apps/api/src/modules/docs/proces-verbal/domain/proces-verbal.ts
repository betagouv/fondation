import { makeId, type Id } from '../../../../utils/id';
import { assertIsDefined } from '../../../../utils/is-defined';
import type { FormationEnum } from '../../../shared/formation.enum';
import { type DocPropositionOutcomeEnum } from '../../shared/domain/doc-proposition-outcome';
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
import { ProcesVerbalSnapshotMeta } from './snapshot/proces-verbal-snapshot-meta';
import { type ProcesVerbalSnapshotProposition } from './snapshot/proces-verbal-snapshot-proposition';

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

export class ProcesVerbalPropositionReset {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly propositionId: string,
  ) {}
}

export class ProcesVerbalPropositionNoteEdited {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly propositionId: string,
    readonly html: string,
    readonly authorId: string,
  ) {}
}

export class ProcesVerbalPropositionNoteDeleted {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly propositionId: string,
    readonly status: Exclude<ProcesVerbalNoteStatus, 'EDITED'>,
  ) {}
}

/** the slot goes back to the sentence the déport gives */
export class ProcesVerbalPropositionNoteReset {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly propositionId: string,
  ) {}
}

export class ProcesVerbalSectionTitleEdited {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly outcome: DocPropositionOutcomeEnum,
    readonly text: string,
  ) {}
}

export class ProcesVerbalSectionTitleReset {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly outcome: DocPropositionOutcomeEnum,
  ) {}
}

export class ProcesVerbalSectionIntroEdited {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly outcome: DocPropositionOutcomeEnum,
    readonly html: string,
  ) {}
}

export class ProcesVerbalSectionIntroReset {
  constructor(
    readonly procesVerbalId: Id<'ProcesVerbalId'>,
    readonly outcome: DocPropositionOutcomeEnum,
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
  | ProcesVerbalPropositionReset
  | ProcesVerbalPropositionNoteEdited
  | ProcesVerbalPropositionNoteDeleted
  | ProcesVerbalPropositionNoteReset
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
  OrdreDuJourDateUpdated: 'ORDRE_DU_JOUR_DATE',
  OrdreDuJourPropositionsUpdated: 'ORDRE_DU_JOUR_PROPOSITIONS',
  PropositionsDeportsUpdated: 'DEPORT',
  PropositionsOutcomeUpdated: 'OUTCOME',
  PropositionsRapporteursUpdated: 'RAPPORTEURS',
  SessionDateUpdated: 'SESSION_DATE',
} as const satisfies Record<
  Exclude<InvalidateProcesVerbalCommand['type'], 'OrdreDuJourPropositionBlockEdited'>,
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
    diff.propositions.some(
      (proposition) =>
        proposition.action !== 'noop' &&
        proposition.action !== 'rename' &&
        !(proposition.action === 'updateDeports' && proposition.note === 'keep'),
    )
  );
}

export class ProcesVerbalDocumentNotStored extends Error {}

export class ProcesVerbalAlreadyValidated extends Error {}

export class ProcesVerbalWithoutValidatedVersion extends Error {}
export class ProcesVerbalDraftChangedByTheApplication extends Error {}

export class ProcesVerbalPropositionNotHeld extends Error {}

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
    snapshot: Omit<PlainProcesVerbalSnapshot, 'manuallyEditedPart' | 'propositions'>;
  }): ProcesVerbal {
    const procesVerbal = new ProcesVerbal(
      makeId('ProcesVerbalId'),
      ProcesVerbalSnapshot.from({
        ...command.snapshot,
        manuallyEditedPart: { conclusion: false, intro: false },
        propositions: new Map(),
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
    if (command.type === 'OrdreDuJourPropositionBlockEdited') {
      if (!this.snapshot.holdsProposition(command.payload.propositionId)) return;

      this.openDraft('ORDRE_DU_JOUR_TEXT');
      this.#messages.push(new ProcesVerbalPropositionReset(this.id, command.payload.propositionId));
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
    if (command.type === 'OrdreDuJourPropositionBlockEdited') {
      if (this.snapshot.holdsProposition(command.payload.propositionId)) {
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

  resetProposition(command: { propositionId: string }): void {
    this.openDraft();
    this.#messages.push(new ProcesVerbalPropositionReset(this.id, command.propositionId));
  }

  /** writing the text the slot already reads keeps it, and settles a déport changed since */
  editPropositionNote(command: { authorId: string; html: string; propositionId: string }): void {
    if (this.heldProposition(command).readsNote(command.html)) return;

    this.openDraft();
    this.#messages.push(
      new ProcesVerbalPropositionNoteEdited(this.id, command.propositionId, command.html, command.authorId),
    );
  }

  /** the mention leaves the procès-verbal only: the membres stay déporté on the proposition */
  deletePropositionNote(command: { propositionId: string }): void {
    const status = this.heldProposition(command).noteStatusOnRemoval();
    if (!status) return;

    this.openDraft();
    this.#messages.push(new ProcesVerbalPropositionNoteDeleted(this.id, command.propositionId, status));
  }

  resetPropositionNote(command: { propositionId: string }): void {
    if (this.heldProposition(command).isNoteGenerated()) return;

    this.openDraft();
    this.#messages.push(new ProcesVerbalPropositionNoteReset(this.id, command.propositionId));
  }

  private heldProposition(command: { propositionId: string }): ProcesVerbalSnapshotProposition {
    const proposition = this.snapshot.propositionOf(command.propositionId);
    if (!proposition) throw new ProcesVerbalPropositionNotHeld();

    return proposition;
  }

  editSectionTitle(command: { outcome: DocPropositionOutcomeEnum; text: string }): void {
    this.openDraft();
    this.#messages.push(new ProcesVerbalSectionTitleEdited(this.id, command.outcome, command.text));
  }

  resetSectionTitle(command: { outcome: DocPropositionOutcomeEnum }): void {
    this.openDraft();
    this.#messages.push(new ProcesVerbalSectionTitleReset(this.id, command.outcome));
  }

  editSectionIntro(command: { html: string; outcome: DocPropositionOutcomeEnum }): void {
    this.openDraft();
    this.#messages.push(new ProcesVerbalSectionIntroEdited(this.id, command.outcome, command.html));
  }

  resetSectionIntro(command: { outcome: DocPropositionOutcomeEnum }): void {
    this.openDraft();
    this.#messages.push(new ProcesVerbalSectionIntroReset(this.id, command.outcome));
  }
}
