import { isDefined } from '../../../../../utils/is-defined';
import {
  type DocNominationFileOutcomeEnum,
  isFinalDocNominationFileOutcome,
} from '../../../shared/domain/doc-nomination-file-outcome';
import {
  type CurrentNames,
  type NamedMembre,
  namedToday,
  sameMembres,
  sameNames,
} from '../../../shared/domain/named-membre';
import type {
  OfficialReportNoteOutdatedBy,
  OfficialReportNoteStatus,
  OfficialReportSnapshotDiff,
} from '../official-report-types';

/** the slot under the proposition: the déport sentence while nobody wrote there, the reader's text after */
export type OfficialReportSnapshotNote = {
  html: string | null;
  outdatedBy: OfficialReportNoteOutdatedBy | null;
  status: OfficialReportNoteStatus;
};

export type PlainOfficialReportSnapshotFile = {
  hasManuallyEditedHtml: boolean;
  membresDeportes: readonly NamedMembre[];
  nominationFileId: string | null;
  note: OfficialReportSnapshotNote;
  outcome: {
    comment: string | null;
    value: DocNominationFileOutcomeEnum;
  };
  rapporteurs: readonly NamedMembre[];
};

export class OfficialReportSnapshotFile {
  private constructor(
    readonly nominationFileId: string | null,
    readonly rapporteurs: readonly NamedMembre[],
    readonly outcome: { comment: string | null; value: DocNominationFileOutcomeEnum },
    readonly hasManuallyEditedHtml: boolean,
    readonly note: OfficialReportSnapshotNote,
    readonly membresDeportes: readonly NamedMembre[],
  ) {}

  static from(plain: PlainOfficialReportSnapshotFile): OfficialReportSnapshotFile {
    return new OfficialReportSnapshotFile(
      plain.nominationFileId,
      plain.rapporteurs,
      plain.outcome,
      plain.hasManuallyEditedHtml,
      plain.note,
      plain.membresDeportes,
    );
  }

  diff(next: {
    membresDeportes?: readonly NamedMembre[];
    nominationFileId: string;
    outcome?: { comment: string | null; value: DocNominationFileOutcomeEnum };
    rapporteurs?: readonly NamedMembre[];
  }): OfficialReportSnapshotDiff['files'] {
    return [this.blockDiff(next), this.deportDiff(next)].filter(({ action }) => action !== 'noop');
  }

  /** the same membres under the names they bear today */
  diffNames(nominationFileId: string, names: CurrentNames): OfficialReportSnapshotDiff['files'] {
    return this.diff({
      membresDeportes: namedToday(this.membresDeportes, names.membresDeportes),
      nominationFileId,
      rapporteurs: namedToday(this.rapporteurs, names.rapporteurs),
    });
  }

  /** the slot already reads this text, so writing it again changes nothing */
  readsNote(html: string): boolean {
    return this.note.status === 'EDITED' && this.note.html === html && this.note.outdatedBy === null;
  }

  /** emptying the slot is only remembered while a déport would otherwise print its sentence there */
  noteStatusOnRemoval(): Exclude<OfficialReportNoteStatus, 'EDITED'> | null {
    const status = this.membresDeportes.length > 0 ? 'REMOVED' : 'GENERATED';
    const isEmpty = this.note.html === null && this.note.outdatedBy === null;

    return isEmpty && this.note.status === status ? null : status;
  }

  isNoteGenerated(): boolean {
    return this.note.status === 'GENERATED' && this.note.outdatedBy === null;
  }

  private blockDiff(next: {
    nominationFileId: string;
    outcome?: { comment: string | null; value: DocNominationFileOutcomeEnum };
    rapporteurs?: readonly NamedMembre[];
  }): OfficialReportSnapshotDiff['files'][number] {
    const rapporteursChanged =
      isDefined(next.rapporteurs) && !sameMembres(this.rapporteurs, next.rapporteurs);
    const rapporteursRenamed = isDefined(next.rapporteurs) && !sameNames(this.rapporteurs, next.rapporteurs);
    const outcomeChanged = this.outcomeChanged(next);

    if (!rapporteursRenamed && !rapporteursChanged && !outcomeChanged) return { action: 'noop' };

    // a block written by hand keeps the names it gives: only who reports, or the outcome, flags it
    const outdatesBlock = this.hasManuallyEditedHtml && (rapporteursChanged || outcomeChanged);
    return {
      action: outdatesBlock ? 'outdate' : this.hasManuallyEditedHtml ? 'rename' : 'update',
      nominationFileId: next.nominationFileId,
      outcome: outcomeChanged ? next.outcome?.value : undefined,
      outcomeComment: outcomeChanged ? next.outcome?.comment : undefined,
      rapporteurs: rapporteursChanged || rapporteursRenamed ? next.rapporteurs : undefined,
    };
  }

  /**
   * the generated sentence follows the déport, while a text written or removed by hand is kept and
   * flagged, a removed one only when who is déporté changes. A removal outlives the déport it hid only
   * as long as there is something left to hide.
   */
  private deportDiff(next: {
    membresDeportes?: readonly NamedMembre[];
    nominationFileId: string;
  }): OfficialReportSnapshotDiff['files'][number] {
    if (!next.membresDeportes) return { action: 'noop' };

    const whoChanged = !sameMembres(this.membresDeportes, next.membresDeportes);
    if (!whoChanged && sameNames(this.membresDeportes, next.membresDeportes)) {
      return { action: 'noop' };
    }

    const updateDeports = {
      action: 'updateDeports',
      membresDeportes: next.membresDeportes,
      nominationFileId: next.nominationFileId,
    } as const;

    if (this.note.status === 'GENERATED') return { ...updateDeports, note: 'follow' };
    if (this.note.status === 'REMOVED' && next.membresDeportes.length === 0) {
      return { ...updateDeports, note: 'generate' };
    }
    // a removed mention prints no name: a renaming only changes the names it would bring back
    if (this.note.status === 'REMOVED' && !whoChanged) return { ...updateDeports, note: 'keep' };

    // a change of who is déporté outranks a renaming, even one flagged before
    const outdatedBy = whoChanged || this.note.outdatedBy === 'DEPORT' ? 'DEPORT' : 'DESIGNATION';
    return { ...updateDeports, note: 'outdate', outdatedBy };
  }

  outcomeDiffers(next: { comment: string | null; value: DocNominationFileOutcomeEnum }): boolean {
    return (
      this.outcome.value !== next.value || (this.outcome.comment ?? '').trim() !== (next.comment ?? '').trim()
    );
  }

  private outcomeChanged(next: {
    outcome?: { comment: string | null; value: DocNominationFileOutcomeEnum };
  }): boolean {
    if (!next.outcome) return false;

    // the meeting suspended the file: its later outcome is reported by another meeting, not this one
    if (this.outcome.value === 'SUSPENDED' && isFinalDocNominationFileOutcome(next.outcome.value)) {
      return false;
    }

    return this.outcomeDiffers(next.outcome);
  }
}
