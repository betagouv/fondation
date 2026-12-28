import type z from 'zod';

import type { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { writerOf } from '../../../../utils/user.util';
import {
  CALL_FOR_APPLICATIONS_FIELDS,
  type CallForApplicationsField,
  type CallForApplicationsFieldChange,
  type LolfiJuridiction,
  callForApplicationsStatusOf,
  callForApplicationsTypeInSentenceOf,
  callForApplicationsTypeOf,
  canChange,
  canChangeType,
  canDelete,
  canListApplications,
  canPublish,
  changeNeedsConfirmation,
  deletionRefusalOf,
  publicationRefusalOf,
  documentMetadataRequired,
  positionPrecisionLabelOf,
  publicationOf,
  guidelinesAdaptationCheckRequired,
  sortedJuridictions,
  TARGET_JURIDICTION_TYPES,
  targetJuridictionOf,
  targetLabelOf,
  targetPositionOf,
  typeChangeDiscardsText,
  typeChangeRefusalOf,
} from '../../domain/call-for-applications';
import {
  documentEditNeedsConfirmation,
  documentStatusOf,
  callForApplicationsDocumentStatusOf,
  callForApplicationsDocumentSummaryOf,
  canGenerateDocument,
  documentStatusSinceOf,
} from '../../domain/call-for-applications-document';
import {
  type ChangedItem,
  type ChangedItems,
  callForApplicationsHistoryChangesOf,
  lastUpdateOf,
} from '../../domain/call-for-applications-history';
import { generalCallHeadOf } from '../../domain/call-for-applications-posts';
import { courDeCassationChamberOf } from '../../domain/cour-de-cassation-chamber';
import {
  postTitleOf,
  sortedTargetPositions,
  type TargetPosition,
  targetPositionLabelOf,
} from '../../domain/target-position';
import type { callForApplicationsSchema } from '../call-for-applications.dto';
import { SIGNED_DOCUMENT_SELECT } from '../signed-document.select';

export const CALL_SELECT = {
  _count: { select: { applications: true } },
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
  targetPositions: {
    orderBy: { rank: 'asc' },
    select: {
      adaptsGuidelines: true,
      chamber: true,
      id: true,
      position: true,
      precision: true,
      profiled: true,
      profiledPostId: true,
    },
  },
  type: true,
} satisfies Prisma.CallForApplicationsSelect;

export const COUNTED_APPLICATION_SELECT = {
  callId: true,
  magistrat: { select: { nominationDate: true } },
  status: true,
  submittedAt: true,
} satisfies Prisma.ApplicationSelect;

export const CHANGE_SELECT = {
  action: true,
  at: true,
  author: { select: { firstName: true, id: true, lastName: true } },
  callId: true,
  changedJuridictions: {
    select: {
      field: true,
      fieldChange: true,
      juridiction: { select: { codejur: true, libelle: true, typeJur: true, ville_jur: true } },
    },
  },
  changedPositions: {
    select: { chamber: true, field: true, fieldChange: true, position: true, profiled: true },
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
} satisfies Prisma.CallForApplicationsChangeSelect;

type CallRow = Prisma.CallForApplicationsGetPayload<{ select: typeof CALL_SELECT }>;
type ChangeRow = Prisma.CallForApplicationsChangeGetPayload<{ select: typeof CHANGE_SELECT }>;

const PROFILED_FIELDS: readonly CallForApplicationsField[] = [
  'POSITION_PRECISION',
  'PROFILED_POSITIONS',
  'PROFILED_POST',
];

type JournaledItem = ChangedItem & { fieldChange: CallForApplicationsFieldChange };

function changedItemsByGestureOf(items: readonly JournaledItem[]): ChangedItems {
  const labelsWith = (change: CallForApplicationsFieldChange) =>
    items.filter(({ fieldChange }) => fieldChange === change).map(({ kind, label }) => ({ kind, label }));
  return { added: labelsWith('ADDED'), changed: labelsWith('CHANGED'), removed: labelsWith('REMOVED') };
}

/** the juridictions or the positions a change journaled for the field (none for another field) */
function changedItemsOf(
  field: CallForApplicationsField,
  change: {
    changedJuridictions: readonly {
      field: CallForApplicationsField;
      fieldChange: CallForApplicationsFieldChange;
      juridiction: LolfiJuridiction;
    }[];
    changedPositions: readonly (Pick<TargetPosition, 'chamber' | 'position' | 'profiled'> & {
      field: CallForApplicationsField;
      fieldChange: CallForApplicationsFieldChange;
    })[];
  },
): ChangedItems {
  // an adaptation of the guidelines journals juridictions or positions after the type of its call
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
    ...sortedTargetPositions(change.changedPositions.filter((changed) => changed.field === field)).map(
      (line) => ({
        fieldChange: line.fieldChange,
        kind: 'POSITION' as const,
        // the field already says the post is profiled
        label: PROFILED_FIELDS.includes(field) ? postTitleOf(line) : targetPositionLabelOf(line),
      }),
    ),
  ]);
}

/** the dates and the targets in the order the domain sorts and filters them */
export function callOf({ _count, attachments, ...row }: CallRow) {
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
    hasApplications: _count.applications > 0,
    /** with their LOLFI type for the posts they head: never served as is */
    juridictions,
    publishedOn: DateOnly.fromOptionalUtcDate(row.publishedOn),
    targetJuridictions: juridictions.map(targetJuridictionOf),
    targetJuridictionTypes: TARGET_JURIDICTION_TYPES.filter((type) =>
      row.targetJuridictionTypes.some((target) => target.type === type),
    ),
    targetPositions: sortedTargetPositions(row.targetPositions),
  };
}

function dayOf(change: { at: Date } | null): DateOnly | null {
  return change && DateOnly.fromInstantInParis(change.at);
}

export function callDtoOf(command: {
  activeApplicationCount: number;
  actor: { isAdmin: boolean };
  call: ReturnType<typeof callOf>;
  /** its changes the latest first */
  changes: readonly ChangeRow[];
  isDocumentEdited: boolean;
  today: DateOnly;
}): z.infer<typeof callForApplicationsSchema> {
  const { call } = command;
  const lastUpdate = lastUpdateOf(command.changes);
  const published = publicationOf(command.changes);
  const withDocumentStatus = { ...call, documentStatus: call.document?.status ?? null };
  return {
    activeApplicationCount: command.activeApplicationCount,
    canChange: canChange(call, command.actor),
    canChangeType: canChangeType(call),
    canDelete: canDelete(withDocumentStatus, command.actor),
    canGenerateDocument: canGenerateDocument(call, call.document, command.today),
    canListApplications: canListApplications(call),
    canPublish: canPublish(withDocumentStatus, command.today),
    changeNeedsConfirmation: changeNeedsConfirmation(call),
    comment: call.comment,
    createdOn: call.createdOn.toJson(),
    deadline: call.deadline?.toJson() ?? null,
    deletionRefusal: deletionRefusalOf(withDocumentStatus, command.actor),
    document: call.document && {
      editNeedsConfirmation: documentEditNeedsConfirmation(call.document),
      isGenerated: call.document.isGenerated,
      signedVersionOutdated: call.document.signedVersionOutdated,
      status: callForApplicationsDocumentStatusOf(call.document.status),
      summary: callForApplicationsDocumentSummaryOf(
        call.document.status,
        dayOf(documentStatusSinceOf(call.document.status, command.changes)),
      ),
      typeChangeDiscardsText: typeChangeDiscardsText({ isEdited: command.isDocumentEdited }),
    },
    documentMetadataRequired: documentMetadataRequired(call),
    guidelinesAdaptations: call.guidelinesAdaptations,
    history: command.changes.map((change) => ({
      action: change.action,
      at: change.at.toISOString(),
      by: writerOf(change.author),
      changes: callForApplicationsHistoryChangesOf(
        change.fields
          .toSorted(
            (a, b) =>
              CALL_FOR_APPLICATIONS_FIELDS.indexOf(a.field) - CALL_FOR_APPLICATIONS_FIELDS.indexOf(b.field),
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
    id: call.id,
    lastUpdate: lastUpdate && { at: lastUpdate.at.toISOString(), by: writerOf(lastUpdate.author) },
    publicationRefusal: publicationRefusalOf(withDocumentStatus, command.today),
    published: published && { at: published.at.toISOString(), by: writerOf(published.author) },
    publishedOn: call.publishedOn?.toJson() ?? null,
    guidelinesAdaptationCheckRequired: guidelinesAdaptationCheckRequired(call),
    status: callForApplicationsStatusOf(call.status),
    targetJuridictions: call.targetJuridictions,
    targetJuridictionTypes: call.targetJuridictionTypes.map(generalCallHeadOf),
    targetLabel: targetLabelOf(call),
    targetPositions: call.targetPositions.map((line) => ({
      adaptsGuidelines: line.adaptsGuidelines,
      chamber: line.chamber && courDeCassationChamberOf(line.chamber),
      id: line.id,
      label: targetPositionLabelOf(line),
      position: targetPositionOf(line.position),
      precision: line.precision,
      precisionLabel: line.profiled ? positionPrecisionLabelOf(line, call.targetPositions) : null,
      profiled: line.profiled,
      profiledPostId: line.profiledPostId,
      title: postTitleOf(line),
    })),
    type: callForApplicationsTypeOf(call.type),
    typeChangeRefusal: typeChangeRefusalOf(call),
    typeInSentence: callForApplicationsTypeInSentenceOf(call.type),
  };
}
