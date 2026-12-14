import type z from 'zod';

import type { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { writerOf } from '../../../../utils/user.util';
import {
  COURT_OF_CASSATION_POSITIONS,
  type CourtOfCassationPosition,
} from '../../../shared/court-of-cassation-position.enum';
import {
  CALL_FOR_APPLICATIONS_FIELDS,
  type CallForApplicationsField,
  type CallForApplicationsFieldChange,
  type LolfiCourt,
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
  documentMetadataRequired,
  positionPrecisionLabelOf,
  publicationOf,
  guidelinesAdaptationCheckRequired,
  sortedByHierarchy,
  sortedCourts,
  TARGET_COURT_TYPES,
  targetCourtOf,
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
import type { callForApplicationsSchema } from '../call-for-applications.dto';
import { SIGNED_DOCUMENT_SELECT } from '../signed-document.select';

export const CALL_SELECT = {
  _count: { select: { applications: true } },
  attachments: SIGNED_DOCUMENT_SELECT,
  comment: true,
  createdOn: true,
  deadline: true,
  document: { select: { pdfId: true, signedVersionOutdated: true } },
  id: true,
  publishedOn: true,
  status: true,
  targetCourts: {
    select: {
      adaptsGuidelines: true,
      court: { select: { codejur: true, libelle: true, typeJur: true, ville_jur: true } },
    },
  },
  targetCourtTypes: { select: { type: true } },
  targetPositions: { select: { adaptsGuidelines: true, position: true, precision: true, profiled: true } },
  type: true,
} satisfies Prisma.CallForApplicationsSelect;

export const CHANGE_SELECT = {
  action: true,
  at: true,
  author: { select: { firstName: true, id: true, lastName: true } },
  callId: true,
  changedCourts: {
    select: {
      court: { select: { codejur: true, libelle: true, typeJur: true, ville_jur: true } },
      field: true,
      fieldChange: true,
    },
  },
  changedPositions: { select: { field: true, fieldChange: true, position: true } },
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

type JournaledItem = ChangedItem & { fieldChange: CallForApplicationsFieldChange };

function changedItemsByGestureOf(items: readonly JournaledItem[]): ChangedItems {
  const labelsWith = (change: CallForApplicationsFieldChange) =>
    items.filter(({ fieldChange }) => fieldChange === change).map(({ kind, label }) => ({ kind, label }));
  return { added: labelsWith('ADDED'), changed: labelsWith('CHANGED'), removed: labelsWith('REMOVED') };
}

/** the courts or the positions a change journaled for the field (none for another field) */
function changedItemsOf(
  field: CallForApplicationsField,
  change: {
    changedCourts: readonly {
      court: LolfiCourt;
      field: CallForApplicationsField;
      fieldChange: CallForApplicationsFieldChange;
    }[];
    changedPositions: readonly {
      field: CallForApplicationsField;
      fieldChange: CallForApplicationsFieldChange;
      position: CourtOfCassationPosition;
    }[];
  },
): ChangedItems {
  // an adaptation of the guidelines journals courts or positions after the type of its call
  return changedItemsByGestureOf([
    ...sortedCourts(
      change.changedCourts
        .filter((changed) => changed.field === field)
        .map(({ court, fieldChange }) => ({ ...court, fieldChange })),
    ).map((court) => ({
      fieldChange: court.fieldChange,
      kind: 'COURT' as const,
      label: targetCourtOf(court).label,
    })),
    ...COURT_OF_CASSATION_POSITIONS.flatMap((position) =>
      change.changedPositions
        .filter((changed) => changed.field === field && changed.position === position)
        .map(({ fieldChange }) => ({
          fieldChange,
          kind: 'POSITION' as const,
          label: targetPositionOf(position).label,
        })),
    ),
  ]);
}

/** the dates and the targets in the order the domain sorts and filters them */
export function callOf({ _count, attachments, ...row }: CallRow) {
  const courts = sortedCourts(
    row.targetCourts.map(({ adaptsGuidelines, court }) => ({ ...court, adaptsGuidelines })),
  );
  return {
    ...row,
    /** with their LOLFI type for the posts they head: never served as is */
    courts,
    createdOn: DateOnly.fromUtcDate(row.createdOn),
    deadline: DateOnly.fromOptionalUtcDate(row.deadline),
    document: row.document && {
      signedVersionOutdated: row.document.signedVersionOutdated,
      status: documentStatusOf(row.status, row.document, attachments),
    },
    guidelinesAdaptations: courts.filter(({ adaptsGuidelines }) => adaptsGuidelines).map(targetCourtOf),
    guidelinesAdaptedPositions: sortedByHierarchy(
      row.targetPositions.filter(({ adaptsGuidelines }) => adaptsGuidelines).map(({ position }) => position),
    ),
    // a withdrawn one included
    hasApplications: _count.applications > 0,
    profiledPositions: sortedByHierarchy(
      row.targetPositions.filter(({ profiled }) => profiled).map(({ position }) => position),
    ).map((position) => ({
      position,
      precision: row.targetPositions.find((target) => target.position === position)?.precision ?? null,
    })),
    publishedOn: DateOnly.fromOptionalUtcDate(row.publishedOn),
    targetCourts: courts.map(targetCourtOf),
    targetCourtTypes: TARGET_COURT_TYPES.filter((type) =>
      row.targetCourtTypes.some((target) => target.type === type),
    ),
    targetPositions: sortedByHierarchy(row.targetPositions.map(({ position }) => position)),
  };
}

function dayOf(change: { at: Date } | null): DateOnly | null {
  return change && DateOnly.fromInstantInParis(change.at);
}

export function callDtoOf(command: {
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
    canChange: canChange(call, command.actor),
    canChangeType: canChangeType(call),
    canDelete: canDelete(withDocumentStatus, command.actor),
    canGenerateDocument: canGenerateDocument(call, call.document, command.today),
    canListApplications: canListApplications(call),
    canPublish: canPublish(withDocumentStatus),
    changeNeedsConfirmation: changeNeedsConfirmation(call),
    comment: call.comment,
    createdOn: call.createdOn.toJson(),
    deadline: call.deadline?.toJson() ?? null,
    deletionRefusal: deletionRefusalOf(withDocumentStatus, command.actor),
    document: call.document && {
      editNeedsConfirmation: documentEditNeedsConfirmation(call.document),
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
    guidelinesAdaptedPositions: call.guidelinesAdaptedPositions.map(targetPositionOf),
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
    profiledPositions: call.profiledPositions.map(({ position, precision }) => ({
      position: targetPositionOf(position),
      precision,
      precisionLabel: positionPrecisionLabelOf(position),
    })),
    published: published && { at: published.at.toISOString(), by: writerOf(published.author) },
    publishedOn: call.publishedOn?.toJson() ?? null,
    guidelinesAdaptationCheckRequired: guidelinesAdaptationCheckRequired(call),
    status: callForApplicationsStatusOf(call.status),
    targetCourts: call.targetCourts,
    targetCourtTypes: call.targetCourtTypes.map(generalCallHeadOf),
    targetLabel: targetLabelOf(call),
    targetPositions: call.targetPositions.map(targetPositionOf),
    type: callForApplicationsTypeOf(call.type),
    typeChangeRefusal: typeChangeRefusalOf(call),
    typeInSentence: callForApplicationsTypeInSentenceOf(call.type),
  };
}
