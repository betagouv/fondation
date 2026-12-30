import type { Prisma } from '../../../../../../generated/prisma/client';
import { writerOf } from '../../../../../../utils/user.util';
import type { NamedMembre } from '../../../../shared/domain/named-membre';
import { parseNamedMembres } from '../../../../shared/infrastructure/named-membres';
import { conjunctionList } from '../../../../shared/infrastructure/services/renderers/helpers';
import { escapeHtml } from '../../../../shared/infrastructure/services/renderers/safe-html';
import type { ProcesVerbalPropositionNote } from '../../../domain/proces-verbal-doc-block';
import type { ProcesVerbalNoteOutdatedBy, ProcesVerbalNoteStatus } from '../../../domain/proces-verbal-types';

export type ProcesVerbalStoredNote = {
  /** `{ id, name }[]` in protocol order */
  membresDeportes: Prisma.JsonValue;
  note: string | null;
  noteEditedAt: Date | null;
  noteEditor: { firstName: string; id: string; lastName: string } | null;
  noteOutdatedBy: ProcesVerbalNoteOutdatedBy | null;
  noteStatus: ProcesVerbalNoteStatus;
};

export function deportMention(membresDeportes: readonly NamedMembre[]): string | null {
  if (membresDeportes.length === 0) return null;

  const membres = escapeHtml(conjunctionList(membresDeportes.map(({ name }) => name)));
  const verb = membresDeportes.length > 1 ? "n'ont" : "n'a";
  return `<p><em>Étant précisé que ${membres} ${verb} pas délibéré ni procédé aux actes préparatoires relatifs à cette proposition de nomination.</em></p>`;
}

export function procesVerbalPropositionNote(stored: ProcesVerbalStoredNote): ProcesVerbalPropositionNote {
  const generatedHtml = deportMention(parseNamedMembres(stored.membresDeportes));
  const isEdited = stored.noteStatus === 'EDITED';

  return {
    editedAt: isEdited ? (stored.noteEditedAt?.toISOString() ?? null) : null,
    editedBy: isEdited ? writerOf(stored.noteEditor) : null,
    generatedHtml,
    html: { EDITED: stored.note, GENERATED: generatedHtml, REMOVED: null }[stored.noteStatus],
    outdatedBy: stored.noteOutdatedBy,
  };
}
