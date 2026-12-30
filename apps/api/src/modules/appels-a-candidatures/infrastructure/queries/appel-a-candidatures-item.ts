import type z from 'zod';

import type { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { writerOf } from '../../../../utils/user.util';
import {
  APPEL_A_CANDIDATURES_FIELDS,
  type AppelACandidaturesField,
  type AppelACandidaturesFieldChange,
  type LolfiJuridiction,
  appelACandidaturesStatusOf,
  appelACandidaturesTypeInSentenceOf,
  appelACandidaturesTypeOf,
  canChange,
  canChangeType,
  canDelete,
  canListCandidatures,
  canPublish,
  changeNeedsConfirmation,
  deletionRefusalOf,
  publicationRefusalOf,
  documentMetadataRequired,
  postePrecisionLabelOf,
  publicationOf,
  guidelinesAdaptationCheckRequired,
  sortedJuridictions,
  TARGET_JURIDICTION_TYPES,
  targetJuridictionOf,
  targetLabelOf,
  targetFonctionOf,
  typeChangeDiscardsText,
  typeChangeRefusalOf,
} from '../../domain/appel-a-candidatures';
import {
  documentEditNeedsConfirmation,
  documentStatusOf,
  appelACandidaturesDocumentStatusOf,
  appelACandidaturesDocumentSummaryOf,
  canGenerateDocument,
  documentStatusSinceOf,
} from '../../domain/appel-a-candidatures-document';
import {
  type ChangedItem,
  type ChangedItems,
  appelACandidaturesHistoryChangesOf,
  lastUpdateOf,
} from '../../domain/appel-a-candidatures-history';
import { generalAppelHeadOf } from '../../domain/appel-a-candidatures-postes';
import { courDeCassationChamberOf } from '../../domain/cour-de-cassation-chamber';
import {
  posteTitleOf,
  sortedTargetPostes,
  type TargetPoste,
  targetPosteLabelOf,
} from '../../domain/target-poste';
import type { appelACandidaturesSchema } from '../appel-a-candidatures.dto';
import { SIGNED_DOCUMENT_SELECT } from '../signed-document.select';

export const APPEL_SELECT = {
  _count: { select: { candidatures: true } },
  attachments: SIGNED_DOCUMENT_SELECT,
  comment: true,
  createdOn: true,
  deadline: true,
  document: { select: { pdfId: true } },
  id: true,
  publishedOn: true,
  signedVersionOutdated: true,
  status: true,
  targetJuridictions: {
    select: {
      adaptsGuidelines: true,
      juridiction: { select: { codejur: true, libelle: true, typeJur: true, ville_jur: true } },
    },
  },
  targetJuridictionTypes: { select: { type: true } },
  targetPostes: {
    orderBy: { rank: 'asc' },
    select: {
      adaptsGuidelines: true,
      chamber: true,
      fonction: true,
      id: true,
      posteProfileId: true,
      precision: true,
      profiled: true,
    },
  },
  type: true,
} satisfies Prisma.AppelACandidaturesSelect;

export const COUNTED_CANDIDATURE_SELECT = {
  appelId: true,
  magistrat: { select: { nominationDate: true } },
  status: true,
  submittedAt: true,
} satisfies Prisma.CandidatureSelect;

export const CHANGE_SELECT = {
  action: true,
  appelId: true,
  at: true,
  author: { select: { firstName: true, id: true, lastName: true } },
  changedJuridictions: {
    select: {
      field: true,
      fieldChange: true,
      juridiction: { select: { codejur: true, libelle: true, typeJur: true, ville_jur: true } },
    },
  },
  changedPostes: {
    select: { chamber: true, field: true, fieldChange: true, fonction: true, profiled: true },
  },
  fields: {
    select: {
      dateAfter: true,
      dateBefore: true,
      field: true,
      fieldChange: true,
      typeAfter: true,
      typeBefore: true,
    },
  },
} satisfies Prisma.AppelACandidaturesChangeSelect;

type AppelRow = Prisma.AppelACandidaturesGetPayload<{ select: typeof APPEL_SELECT }>;
type ChangeRow = Prisma.AppelACandidaturesChangeGetPayload<{ select: typeof CHANGE_SELECT }>;

const PROFILED_FIELDS: readonly AppelACandidaturesField[] = [
  'POSTE_PRECISION',
  'POSTE_PROFILE',
  'POSTES_PROFILES',
];

type JournaledItem = ChangedItem & { fieldChange: AppelACandidaturesFieldChange };

function changedItemsByGestureOf(items: readonly JournaledItem[]): ChangedItems {
  const labelsWith = (change: AppelACandidaturesFieldChange) =>
    items.filter(({ fieldChange }) => fieldChange === change).map(({ kind, label }) => ({ kind, label }));
  return { added: labelsWith('ADDED'), changed: labelsWith('CHANGED'), removed: labelsWith('REMOVED') };
}

/** the juridictions or the fonctions a change journaled for the field (none for another field) */
function changedItemsOf(
  field: AppelACandidaturesField,
  change: {
    changedJuridictions: readonly {
      field: AppelACandidaturesField;
      fieldChange: AppelACandidaturesFieldChange;
      juridiction: LolfiJuridiction;
    }[];
    changedPostes: readonly (Pick<TargetPoste, 'chamber' | 'fonction' | 'profiled'> & {
      field: AppelACandidaturesField;
      fieldChange: AppelACandidaturesFieldChange;
    })[];
  },
): ChangedItems {
  // an adaptation of the guidelines journals juridictions or fonctions after the type of its appel
  return changedItemsByGestureOf([
    ...sortedJuridictions(
      change.changedJuridictions
        .filter((changed) => changed.field === field)
        .map(({ fieldChange, juridiction }) => ({ ...juridiction, fieldChange })),
    ).map((juridiction) => ({
      fieldChange: juridiction.fieldChange,
      kind: 'JURIDICTION' as const,
      label: targetJuridictionOf(juridiction).label,
    })),
    ...sortedTargetPostes(change.changedPostes.filter((changed) => changed.field === field)).map((line) => ({
      fieldChange: line.fieldChange,
      kind: 'POSTE' as const,
      // the field already says the poste is profiled
      label: PROFILED_FIELDS.includes(field) ? posteTitleOf(line) : targetPosteLabelOf(line),
    })),
  ]);
}

/** the dates and the targets in the order the domain sorts and filters them */
export function appelOf({ _count, attachments, ...row }: AppelRow) {
  const documentStatus = documentStatusOf(row, row.document, attachments);
  const juridictions = sortedJuridictions(
    row.targetJuridictions.map(({ adaptsGuidelines, juridiction }) => ({ ...juridiction, adaptsGuidelines })),
  );
  return {
    ...row,
    createdOn: DateOnly.fromUtcDate(row.createdOn),
    deadline: DateOnly.fromOptionalUtcDate(row.deadline),
    document: documentStatus && {
      isGenerated: row.document !== null,
      signedVersionOutdated: row.signedVersionOutdated,
      status: documentStatus,
    },
    guidelinesAdaptations: juridictions
      .filter(({ adaptsGuidelines }) => adaptsGuidelines)
      .map(targetJuridictionOf),
    // a withdrawn one included
    hasCandidatures: _count.candidatures > 0,
    /** with their LOLFI type for the postes they head: never served as is */
    juridictions,
    publishedOn: DateOnly.fromOptionalUtcDate(row.publishedOn),
    targetJuridictions: juridictions.map(targetJuridictionOf),
    targetJuridictionTypes: TARGET_JURIDICTION_TYPES.filter((type) =>
      row.targetJuridictionTypes.some((target) => target.type === type),
    ),
    targetPostes: sortedTargetPostes(row.targetPostes),
  };
}

function dayOf(change: { at: Date } | null): DateOnly | null {
  return change && DateOnly.fromInstantInParis(change.at);
}

export function appelDtoOf(command: {
  activeCandidatureCount: number;
  actor: { isAdmin: boolean };
  appel: ReturnType<typeof appelOf>;
  /** its changes the latest first */
  changes: readonly ChangeRow[];
  isDocumentEdited: boolean;
  today: DateOnly;
}): z.infer<typeof appelACandidaturesSchema> {
  const { appel } = command;
  const lastUpdate = lastUpdateOf(command.changes);
  const published = publicationOf(command.changes);
  const withDocumentStatus = { ...appel, documentStatus: appel.document?.status ?? null };
  return {
    activeCandidatureCount: command.activeCandidatureCount,
    canChange: canChange(appel, command.actor),
    canChangeType: canChangeType(appel),
    canDelete: canDelete(withDocumentStatus, command.actor),
    canGenerateDocument: canGenerateDocument(appel, appel.document, command.today),
    canListCandidatures: canListCandidatures(appel),
    canPublish: canPublish(withDocumentStatus, command.today),
    changeNeedsConfirmation: changeNeedsConfirmation(appel),
    comment: appel.comment,
    createdOn: appel.createdOn.toJson(),
    deadline: appel.deadline?.toJson() ?? null,
    deletionRefusal: deletionRefusalOf(withDocumentStatus, command.actor),
    document: appel.document && {
      editNeedsConfirmation: documentEditNeedsConfirmation(appel.document),
      isGenerated: appel.document.isGenerated,
      signedVersionOutdated: appel.document.signedVersionOutdated,
      status: appelACandidaturesDocumentStatusOf(appel.document.status),
      summary: appelACandidaturesDocumentSummaryOf(
        appel.document.status,
        dayOf(documentStatusSinceOf(appel.document.status, command.changes)),
      ),
      typeChangeDiscardsText: typeChangeDiscardsText({ isEdited: command.isDocumentEdited }),
    },
    documentMetadataRequired: documentMetadataRequired(appel),
    guidelinesAdaptations: appel.guidelinesAdaptations,
    history: command.changes.map((change) => ({
      action: change.action,
      at: change.at.toISOString(),
      by: writerOf(change.author),
      changes: appelACandidaturesHistoryChangesOf(
        change.fields
          .toSorted(
            (a, b) =>
              APPEL_A_CANDIDATURES_FIELDS.indexOf(a.field) - APPEL_A_CANDIDATURES_FIELDS.indexOf(b.field),
          )
          .map(({ fieldChange, ...journaled }) => ({
            ...journaled,
            change: fieldChange,
            dateAfter: DateOnly.fromOptionalUtcDate(journaled.dateAfter),
            dateBefore: DateOnly.fromOptionalUtcDate(journaled.dateBefore),
            items: changedItemsOf(journaled.field, change),
          })),
      ),
    })),
    id: appel.id,
    lastUpdate: lastUpdate && { at: lastUpdate.at.toISOString(), by: writerOf(lastUpdate.author) },
    publicationRefusal: publicationRefusalOf(withDocumentStatus, command.today),
    published: published && { at: published.at.toISOString(), by: writerOf(published.author) },
    publishedOn: appel.publishedOn?.toJson() ?? null,
    guidelinesAdaptationCheckRequired: guidelinesAdaptationCheckRequired(appel),
    status: appelACandidaturesStatusOf(appel.status),
    targetJuridictions: appel.targetJuridictions,
    targetJuridictionTypes: appel.targetJuridictionTypes.map(generalAppelHeadOf),
    targetLabel: targetLabelOf(appel),
    targetPostes: appel.targetPostes.map((line) => ({
      adaptsGuidelines: line.adaptsGuidelines,
      chamber: line.chamber && courDeCassationChamberOf(line.chamber),
      fonction: targetFonctionOf(line.fonction),
      id: line.id,
      label: targetPosteLabelOf(line),
      posteProfileId: line.posteProfileId,
      precision: line.precision,
      precisionLabel: line.profiled ? postePrecisionLabelOf(line, appel.targetPostes) : null,
      profiled: line.profiled,
      title: posteTitleOf(line),
    })),
    type: appelACandidaturesTypeOf(appel.type),
    typeChangeRefusal: typeChangeRefusalOf(appel),
    typeInSentence: appelACandidaturesTypeInSentenceOf(appel.type),
  };
}
