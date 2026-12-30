import { isDefined } from '../../../../../utils/is-defined';
import {
  type DocIssuePropositionEnum,
  isFinalDocIssueProposition,
} from '../../../shared/domain/doc-issue-proposition';
import {
  type CurrentNames,
  type NamedMembre,
  namedToday,
  sameMembres,
  sameNames,
} from '../../../shared/domain/named-membre';
import type {
  ProcesVerbalNoteOutdatedBy,
  ProcesVerbalNoteStatus,
  ProcesVerbalSnapshotDiff,
} from '../proces-verbal-types';

/** the slot under the proposition: the déport sentence while nobody wrote there, the reader's text after */
export type ProcesVerbalSnapshotNote = {
  html: string | null;
  outdatedBy: ProcesVerbalNoteOutdatedBy | null;
  status: ProcesVerbalNoteStatus;
};

export type PlainProcesVerbalSnapshotProposition = {
  hasManuallyEditedHtml: boolean;
  issue: {
    comment: string | null;
    value: DocIssuePropositionEnum;
  };
  membresDeportes: readonly NamedMembre[];
  note: ProcesVerbalSnapshotNote;
  propositionId: string | null;
  rapporteurs: readonly NamedMembre[];
};

export class ProcesVerbalSnapshotProposition {
  private constructor(
    readonly propositionId: string | null,
    readonly rapporteurs: readonly NamedMembre[],
    readonly issue: { comment: string | null; value: DocIssuePropositionEnum },
    readonly hasManuallyEditedHtml: boolean,
    readonly note: ProcesVerbalSnapshotNote,
    readonly membresDeportes: readonly NamedMembre[],
  ) {}

  static from(plain: PlainProcesVerbalSnapshotProposition): ProcesVerbalSnapshotProposition {
    return new ProcesVerbalSnapshotProposition(
      plain.propositionId,
      plain.rapporteurs,
      plain.issue,
      plain.hasManuallyEditedHtml,
      plain.note,
      plain.membresDeportes,
    );
  }

  diff(next: {
    issue?: { comment: string | null; value: DocIssuePropositionEnum };
    membresDeportes?: readonly NamedMembre[];
    propositionId: string;
    rapporteurs?: readonly NamedMembre[];
  }): ProcesVerbalSnapshotDiff['propositions'] {
    return [this.blockDiff(next), this.deportDiff(next)].filter(({ action }) => action !== 'noop');
  }

  /** the same membres under the names they bear today */
  diffNames(propositionId: string, names: CurrentNames): ProcesVerbalSnapshotDiff['propositions'] {
    return this.diff({
      membresDeportes: namedToday(this.membresDeportes, names.membresDeportes),
      propositionId,
      rapporteurs: namedToday(this.rapporteurs, names.rapporteurs),
    });
  }

  /** the slot already reads this text, so writing it again changes nothing */
  readsNote(html: string): boolean {
    return this.note.status === 'EDITED' && this.note.html === html && this.note.outdatedBy === null;
  }

  /** emptying the slot is only remembered while a déport would otherwise print its sentence there */
  noteStatusOnRemoval(): Exclude<ProcesVerbalNoteStatus, 'EDITED'> | null {
    const status = this.membresDeportes.length > 0 ? 'REMOVED' : 'GENERATED';
    const isEmpty = this.note.html === null && this.note.outdatedBy === null;

    return isEmpty && this.note.status === status ? null : status;
  }

  isNoteGenerated(): boolean {
    return this.note.status === 'GENERATED' && this.note.outdatedBy === null;
  }

  private blockDiff(next: {
    issue?: { comment: string | null; value: DocIssuePropositionEnum };
    propositionId: string;
    rapporteurs?: readonly NamedMembre[];
  }): ProcesVerbalSnapshotDiff['propositions'][number] {
    const rapporteursChanged =
      isDefined(next.rapporteurs) && !sameMembres(this.rapporteurs, next.rapporteurs);
    const rapporteursRenamed = isDefined(next.rapporteurs) && !sameNames(this.rapporteurs, next.rapporteurs);
    const issueChanged = this.issueChanged(next);

    if (!rapporteursRenamed && !rapporteursChanged && !issueChanged) return { action: 'noop' };

    // a block written by hand keeps the names it gives: only who reports, or the issue, flags it
    const outdatesBlock = this.hasManuallyEditedHtml && (rapporteursChanged || issueChanged);
    return {
      action: outdatesBlock ? 'outdate' : this.hasManuallyEditedHtml ? 'rename' : 'update',
      issue: issueChanged ? next.issue?.value : undefined,
      issueComment: issueChanged ? next.issue?.comment : undefined,
      propositionId: next.propositionId,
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
    propositionId: string;
  }): ProcesVerbalSnapshotDiff['propositions'][number] {
    if (!next.membresDeportes) return { action: 'noop' };

    const whoChanged = !sameMembres(this.membresDeportes, next.membresDeportes);
    if (!whoChanged && sameNames(this.membresDeportes, next.membresDeportes)) {
      return { action: 'noop' };
    }

    const updateDeports = {
      action: 'updateDeports',
      membresDeportes: next.membresDeportes,
      propositionId: next.propositionId,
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

  issueDiffers(next: { comment: string | null; value: DocIssuePropositionEnum }): boolean {
    return (
      this.issue.value !== next.value || (this.issue.comment ?? '').trim() !== (next.comment ?? '').trim()
    );
  }

  private issueChanged(next: {
    issue?: { comment: string | null; value: DocIssuePropositionEnum };
  }): boolean {
    if (!next.issue) return false;

    // the meeting suspended the proposition: its later issue is reported by another meeting, not this one
    if (this.issue.value === 'SURSIS_A_STATUER' && isFinalDocIssueProposition(next.issue.value)) {
      return false;
    }

    return this.issueDiffers(next.issue);
  }
}
