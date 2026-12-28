import { frenchDate } from '../../../utils/french-date';
import { lowerFirst, requiresElision } from '../../../utils/french-words';

import {
  type AddedAndRemoved,
  type CallForApplicationsAction,
  type CallForApplicationsChangedField,
  type CallForApplicationsField,
  type CallForApplicationsFieldChange,
  callForApplicationsTypeOf,
  GUIDELINES_ADAPTATION_LABEL,
  publicationOf,
} from './call-for-applications';
import { callForApplicationsAttachmentTypeOf } from './call-for-applications-attachments';

const LIST_FORMAT = new Intl.ListFormat('fr');

/** the history reads "a ajouté un commentaire et modifié la date limite du 10/01/2027 au 15/01/2027" */
const FIELD_CHANGE_LABELS: Record<CallForApplicationsFieldChange, string> = {
  ADDED: 'ajouté',
  CHANGED: 'modifié',
  REMOVED: 'retiré',
};

/** the same label whatever the change */
function always(label: string): Record<CallForApplicationsFieldChange, string> {
  return { ADDED: label, CHANGED: label, REMOVED: label };
}

/** an added comment takes an indefinite article: "ajouté un commentaire" */
const FIELD_LABELS: Record<CallForApplicationsField, Record<CallForApplicationsFieldChange, string>> = {
  ATTACHMENT: always('une pièce jointe'),
  COMMENT: { ADDED: 'un commentaire', CHANGED: 'le commentaire', REMOVED: 'le commentaire' },
  DEADLINE: always('la date limite'),
  DOCUMENT_DATE: always('la date du document'),
  DOCUMENT_RECIPIENTS: always('la civilité des destinataires du document'),
  DOCUMENT_SIGNATORY: always('le signataire du document'),
  DOCUMENT_SIGNED: always(`l'${lowerFirst(callForApplicationsAttachmentTypeOf('SIGNED_DOCUMENT').label)}`),
  DOCUMENT_TEXT: always('le texte du document'),
  GUIDELINES_ADAPTATION: always(`l'${lowerFirst(GUIDELINES_ADAPTATION_LABEL)}`),
  POSITION_PRECISION: always('la précision des postes profilés'),
  PROFILED_POSITIONS: always('les postes profilés'),
  PROFILED_POST: always('le poste profilé'),
  PUBLISHED_ON: always('la date de publication'),
  TARGET_JURIDICTION_TYPES: always('les postes cibles'),
  TARGET_JURIDICTIONS: always('les juridictions cibles'),
  TARGET_POSITIONS: always('les postes cibles'),
  TYPE: always("le type d'appel"),
};

/** the values journaled with the field (none for a change journaled before they were) */
function valuesOf(changed: CallForApplicationsChangedField): string {
  const { dateAfter, dateBefore, typeAfter, typeBefore } = changed;
  if (dateBefore && dateAfter) return ` du ${frenchDate(dateBefore)} au ${frenchDate(dateAfter)}`;
  const date = dateAfter ?? dateBefore;
  if (date) return ` du ${frenchDate(date)}`;
  if (typeBefore && typeAfter)
    return ` de ${callForApplicationsTypeOf(typeBefore).label} en ${callForApplicationsTypeOf(typeAfter).label}`;
  return '';
}

/** beyond this count the history names the juridictions or the positions in a tooltip rather than in its sentence */
const NAMED_ITEMS_MAX = 3;

/** the words of a list field once its items are named ("aux juridictions cibles") or counted ("5 juridictions cibles") */
const LIST_WORDS: Partial<
  Record<CallForApplicationsField, { added: string; counted: string; removed: string }>
> = {
  GUIDELINES_ADAPTATION: {
    added: "à l'adaptation aux lignes directrices de gestion",
    counted: "pour l'adaptation aux lignes directrices de gestion",
    removed: "de l'adaptation aux lignes directrices de gestion",
  },
  PROFILED_POSITIONS: { added: 'aux postes profilés', counted: 'profilés', removed: 'des postes profilés' },
  TARGET_JURIDICTIONS: {
    added: 'aux juridictions cibles',
    counted: 'cibles',
    removed: 'des juridictions cibles',
  },
  TARGET_POSITIONS: { added: 'aux postes cibles', counted: 'cibles', removed: 'des postes cibles' },
};

/** a counted list names what it counts */
const COUNTED_NOUNS = { JURIDICTION: 'juridictions', POSITION: 'postes' } as const;

/** a juridiction or a position the change journaled */
export type ChangedItem = { kind: keyof typeof COUNTED_NOUNS; label: string };

/** with its article: "la cour d'appel d'Agen" or "l'auditeur 2e grade" (a cour d'appel is the only feminine) */
function inSentence({ label }: ChangedItem): string {
  // a juridiction without a label in the referential shows its code ("TJ  GRASSE") which takes no article
  if (label === label.toUpperCase()) return label;
  if (requiresElision(label)) return `l'${lowerFirst(label)}`;
  return `${label.startsWith('Cour') ? 'la' : 'le'} ${lowerFirst(label)}`;
}

const PRECISION_GESTURES = ['ADDED', 'CHANGED', 'REMOVED'] as const;

/** the fields journaled line by line: "modifié la précision du conseiller et le poste profilé de l'auditeur" */
const LINE_FIELDS: Partial<Record<CallForApplicationsField, string>> = {
  POSITION_PRECISION: 'la précision',
  PROFILED_POST: 'le poste profilé',
};

function precisionItemsOf(
  items: ChangedItems,
  gesture: CallForApplicationsFieldChange,
): readonly ChangedItem[] {
  return { ADDED: items.added, CHANGED: items.changed, REMOVED: items.removed }[gesture];
}

/** "2 postes de conseiller (profilé)": several profiled posts of a position share its name */
function postsCounted(label: string, count: number): string {
  return `${count} postes ${requiresElision(label) ? "d'" : 'de '}${lowerFirst(label)}`;
}

/** "le conseiller (profilé)" or "2 postes de conseiller (profilé)" */
function namedItems(items: readonly ChangedItem[]): string[] {
  return [...Map.groupBy(items, ({ label }) => label)].map(([, same]) =>
    same.length > 1 ? postsCounted(same[0]!.label, same.length) : inSentence(same[0]!),
  );
}

/** "du conseiller" or "de 2 postes de conseiller" */
function ofPositions(items: readonly ChangedItem[]): string[] {
  return [...Map.groupBy(items, ({ label }) => label)].map(([label, { length }]) => {
    if (length > 1) return `de ${postsCounted(label, length)}`;
    return requiresElision(label) ? `de l'${lowerFirst(label)}` : `du ${lowerFirst(label)}`;
  });
}

/**
 * a change of the document counts when it moves the dates of the call but not when it touches only its own date or its
 * text. Once the call is published only the updates since count: the publication tells the rest
 */
export function lastUpdateOf<
  Change extends { action: CallForApplicationsAction; fields: readonly { field: string }[] },
>(changesLatestFirst: readonly Change[]): Change | null {
  const publication = publicationOf(changesLatestFirst);
  const counted = publication
    ? changesLatestFirst.slice(0, changesLatestFirst.indexOf(publication))
    : changesLatestFirst;
  return counted.find(({ fields }) => fields.some(({ field }) => !field.startsWith('DOCUMENT_'))) ?? null;
}

type HistoryEntry = {
  change: { id: CallForApplicationsFieldChange; label: string };
  label: string;
  /** the juridictions or the positions too many to name in the sentence */
  targets: { label: string }[] | null;
};

export type ChangedItems = AddedAndRemoved<ChangedItem> & { changed: readonly ChangedItem[] };

export type ChangedFieldWithItems = CallForApplicationsChangedField & { items: ChangedItems };

type Pending = {
  change: CallForApplicationsFieldChange;
  labels: string[];
  shared: boolean;
  targets: { label: string }[] | null;
};

/** the changes of an update as the history reads them: each gesture on a list stands alone so that its items stay
 * with their verb and the other fields share theirs ("modifié la date limite et le commentaire") */
export function callForApplicationsHistoryChangesOf(
  fields: readonly ChangedFieldWithItems[],
): HistoryEntry[] {
  const pending: Pending[] = [];
  const listsWithItems = fields.filter(
    ({ field, items }) => LIST_WORDS[field] && items.added.length + items.removed.length > 0,
  ).length;
  for (const changed of fields) {
    const precisions = PRECISION_GESTURES.map(
      (gesture) => [gesture, precisionItemsOf(changed.items, gesture)] as const,
    );
    const lineField = LINE_FIELDS[changed.field];
    if (lineField && precisions.some(([, items]) => items.length > 0)) {
      for (const [gesture, items] of precisions) {
        if (items.length === 0) continue;
        const label = `${lineField} ${LIST_FORMAT.format(ofPositions(items))}`;
        const group = pending.find(({ change, shared }) => shared && change === gesture);
        if (group) group.labels.push(label);
        else pending.push({ change: gesture, labels: [label], shared: true, targets: null });
      }
      continue;
    }

    const words = LIST_WORDS[changed.field];
    const { added, removed } = changed.items;
    // a change journaled before its items were reads like any other field
    if (words && added.length + removed.length > 0) {
      // both ways a list of targets goes without saying unless another list changed too
      const both =
        changed.field !== 'GUIDELINES_ADAPTATION' &&
        changed.field !== 'PROFILED_POSITIONS' &&
        added.length > 0 &&
        removed.length > 0 &&
        listsWithItems === 1;
      const gestures: [CallForApplicationsFieldChange, readonly ChangedItem[], string][] = [
        ['ADDED', added, words.added],
        ['REMOVED', removed, words.removed],
      ];
      for (const [gesture, items, fieldWords] of gestures) {
        if (items.length === 0) continue;
        const counted = items.length > NAMED_ITEMS_MAX;
        const named = counted
          ? `${items.length} ${COUNTED_NOUNS[items[0]!.kind]} ${words.counted}`
          : LIST_FORMAT.format(namedItems(items));
        pending.push({
          change: gesture,
          labels: [both || counted ? named : `${named} ${fieldWords}`],
          shared: false,
          targets: counted ? items.map(({ label }) => ({ label })) : null,
        });
      }
      continue;
    }

    const label = `${FIELD_LABELS[changed.field][changed.change]}${valuesOf(changed)}`;
    const group = pending.find(({ change, shared }) => shared && change === changed.change);
    if (group) group.labels.push(label);
    else pending.push({ change: changed.change, labels: [label], shared: true, targets: null });
  }

  return pending.map(({ change, labels, targets }) => ({
    change: { id: change, label: FIELD_CHANGE_LABELS[change] },
    label: LIST_FORMAT.format(labels),
    targets,
  }));
}
