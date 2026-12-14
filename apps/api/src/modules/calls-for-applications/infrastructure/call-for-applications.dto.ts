import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { COMMENT_MAX_LENGTH } from '../../../utils/comment';
import { dateOnlyJsonSchema, typedDateSchema } from '../../../utils/date-only';
import { listOf } from '../../../utils/query-list';
import { lastChangeSchema, writerSchema } from '../../../utils/user.util';
import { attachmentFiles } from '../../framework/files';
import { createSortableDto } from '../../framework/sorting';
import { COURT_OF_CASSATION_POSITIONS } from '../../shared/court-of-cassation-position.enum';
import { GenderEnum } from '../../shared/gender.enum';
import {
  CALL_FOR_APPLICATIONS_ACTIONS,
  CALL_FOR_APPLICATIONS_FIELD_CHANGES,
  CALL_FOR_APPLICATIONS_STATUSES,
  CALL_FOR_APPLICATIONS_TYPES,
  POSITION_PRECISION_MAX_LENGTH,
  TARGET_COURT_TYPES,
} from '../domain/call-for-applications';
import { CALL_FOR_APPLICATIONS_ATTACHMENT_TYPES } from '../domain/call-for-applications-attachments';
import {
  CALL_FOR_APPLICATIONS_DOCUMENT_STATUSES,
  CALL_FOR_APPLICATIONS_SIGNATORIES,
} from '../domain/call-for-applications-document';
import { CALL_FOR_APPLICATIONS_PERIODS } from '../domain/call-for-applications-period';
import { RECIPIENT_OFFICES } from '../domain/call-for-applications-recipients';
import { CALL_FOR_APPLICATIONS_SORTABLE_COLUMNS } from '../domain/call-for-applications-sorting';

export const callForApplicationsTypeSchema = z.object({
  id: z.enum(CALL_FOR_APPLICATIONS_TYPES),
  label: z.string(),
});
export const callForApplicationsStatusSchema = z.object({
  id: z.enum(CALL_FOR_APPLICATIONS_STATUSES),
  label: z.string(),
});
/** the type puts back in its group a court that the form no longer offers once removed */
export const targetCourtSchema = z.object({
  id: z.string(),
  label: z.string(),
  shortLabel: z.string(),
  type: z.enum(TARGET_COURT_TYPES),
});
export const targetCourtTypeSchema = z.object({ id: z.enum(TARGET_COURT_TYPES), label: z.string() });
/** a court or a position an update added to the targets of a call or removed from them */
export const changedTargetSchema = z.object({ label: z.string() });
export const targetPositionSchema = z.object({ id: z.enum(COURT_OF_CASSATION_POSITIONS), label: z.string() });
export const callForApplicationsFieldChangeSchema = z.object({
  id: z.enum(CALL_FOR_APPLICATIONS_FIELD_CHANGES),
  label: z.string(),
});
export const callForApplicationsPeriodSchema = z.object({
  id: z.enum(CALL_FOR_APPLICATIONS_PERIODS),
  label: z.string(),
});
export const callForApplicationsDocumentStatusSchema = z.object({
  id: z.enum(CALL_FOR_APPLICATIONS_DOCUMENT_STATUSES),
  label: z.string(),
});
export const callForApplicationsSchema = z.object({
  /** whether the user may update the call */
  canChange: z.boolean(),
  /** whether the form of an update lets the type change: never once the call is published or received an application */
  canChangeType: z.boolean(),
  /** whether the user may delete the call: never once it received an application and only by an administrator once it is published or its document validated */
  canDelete: z.boolean(),
  canGenerateDocument: z.boolean(),
  /** false on an unpublished call that never received an application: the block of applications explains why it is empty */
  canListApplications: z.boolean(),
  /** once the president signed its document */
  canPublish: z.boolean(),
  changeNeedsConfirmation: z.boolean(),
  /** shown in the form of an update */
  comment: z.string().nullable(),
  createdOn: dateOnlyJsonSchema,
  deadline: dateOnlyJsonSchema.nullable(),
  /** shown on the disabled deletion of a call the user may change */
  deletionRefusal: z.string().nullable(),
  document: z
    .object({
      /** once published its signed version is online: a change of what it prints has it signed again */
      editNeedsConfirmation: z.boolean(),
      /** the signed version online on the website of the CSM no longer matches the call until the next one replaces it */
      signedVersionOutdated: z.boolean(),
      status: callForApplicationsDocumentStatusSchema,
      summary: z.string(),
      typeChangeDiscardsText: z.boolean(),
    })
    .nullable(),
  /** the form of an update requires both dates and the precision of each profiled position */
  documentMetadataRequired: z.boolean(),
  /** the targeted courts for which a specific call adapts the management guidelines to fill the form of an update */
  guidelinesAdaptations: z.array(targetCourtSchema),
  /** the targeted positions for which a call of the Cour de cassation adapts the guidelines */
  guidelinesAdaptedPositions: z.array(targetPositionSchema),
  /** what was done to the call, the latest first: never empty, it holds at least the creation */
  history: z.array(
    z.object({
      action: z.enum(CALL_FOR_APPLICATIONS_ACTIONS),
      at: z.iso.datetime(),
      by: writerSchema,
      /** what an update did in the order of the form: each gesture on a list stands alone and the other fields share their verb */
      changes: z.array(
        z.object({
          change: callForApplicationsFieldChangeSchema,
          /** what the sentence names after the verb: one or more fields with their values or the items of a list */
          label: z.string(),
          /** the courts or the positions too many to name in the sentence (null when the sentence names them) */
          targets: z.array(changedTargetSchema).nullable(),
        }),
      ),
    }),
  ),
  id: z.uuid(),
  /** the latest update (null for a call only created) */
  lastUpdate: lastChangeSchema.nullable(),
  /** the targeted positions whose duties the call details to fill the form of an update */
  profiledPositions: z.array(
    z.object({
      position: targetPositionSchema,
      precision: z.string().nullable(),
      precisionLabel: z.string(),
    }),
  ),
  published: lastChangeSchema.nullable(),
  publishedOn: dateOnlyJsonSchema.nullable(),
  /** the generation of the document reminds to check the call that adapts no guidelines */
  guidelinesAdaptationCheckRequired: z.boolean(),
  status: callForApplicationsStatusSchema,
  /** the courts picked to fill the form of an update */
  targetCourts: z.array(targetCourtSchema),
  /** the heads of the types of courts a general call targets to fill the form of an update */
  targetCourtTypes: z.array(targetCourtTypeSchema),
  /** what the call targets as the list shows it */
  targetLabel: z.string(),
  /** the positions picked to fill the form of an update */
  targetPositions: z.array(targetPositionSchema),
  type: callForApplicationsTypeSchema,
  /** shown on the disabled type in the form of an update (null when the type may still change) */
  typeChangeRefusal: z.string().nullable(),
  /** the type after "l'appel à candidatures" in the sentences that name the call */
  typeInSentence: z.string(),
});

/** every field of the form: an update replaces them all */
const callForApplicationsForm = z.object({
  comment: z.string().max(COMMENT_MAX_LENGTH).nullish(),
  deadline: typedDateSchema.nullish(),
  /** the targeted courts of a specific call for which it waives the time in post the management guidelines ask */
  guidelinesAdaptations: z.array(z.string().max(100)).max(500).nullish(),
  /** the targeted positions of a call of the Cour de cassation for which it adapts the guidelines */
  guidelinesAdaptedPositions: z
    .array(z.enum(COURT_OF_CASSATION_POSITIONS))
    .max(COURT_OF_CASSATION_POSITIONS.length)
    .nullish(),
  /** the targeted positions whose duties the call details */
  profiledPositions: z
    .array(
      z.object({
        position: z.enum(COURT_OF_CASSATION_POSITIONS),
        precision: z.string().max(POSITION_PRECISION_MAX_LENGTH).nullish(),
      }),
    )
    .max(COURT_OF_CASSATION_POSITIONS.length)
    .nullish(),
  publishedOn: typedDateSchema.nullish(),
  /** the ids of the courts in the referential (a few hundred at most) */
  targetCourts: z.array(z.string().max(100)).max(500).nullish(),
  /** the types of courts whose heads a general call targets: all of them when absent */
  targetCourtTypes: z.array(z.enum(TARGET_COURT_TYPES)).max(TARGET_COURT_TYPES.length).nullish(),
  targetPositions: z
    .array(z.enum(COURT_OF_CASSATION_POSITIONS))
    .max(COURT_OF_CASSATION_POSITIONS.length)
    .nullish(),
  type: z.enum(CALL_FOR_APPLICATIONS_TYPES),
});

export class CreateCallForApplicationsDto extends createZodDto(callForApplicationsForm) {}

export class UpdateCallForApplicationsDto extends createZodDto(callForApplicationsForm) {}

export class ListCallsForApplicationsDto extends createSortableDto(
  z.object({
    period: z.enum(CALL_FOR_APPLICATIONS_PERIODS),
    sortBy: z.enum(CALL_FOR_APPLICATIONS_SORTABLE_COLUMNS).optional(),
    statuses: listOf(z.enum(CALL_FOR_APPLICATIONS_STATUSES)),
    types: listOf(z.enum(CALL_FOR_APPLICATIONS_TYPES)),
    years: listOf(
      z
        .string()
        .regex(/^\d{4}$/)
        .transform(Number),
    ),
  }),
) {}

/** the dates the user checked before confirming: the call is refused if they changed since */
export class PublishCallForApplicationsDto extends createZodDto(
  z.object({ deadline: typedDateSchema, publishedOn: typedDateSchema }),
) {}

export class CreatedCallForApplicationsDto extends createZodDto(z.object({ id: z.uuid() })) {}

/** the publication and the deadline are those of the call */
const callForApplicationsDocumentForm = z.object({
  date: typedDateSchema,
  deadline: typedDateSchema.nullish(),
  /** the precision of the profiled positions that the document prints: those left out keep their own */
  precisions: z
    .array(
      z.object({
        position: z.enum(COURT_OF_CASSATION_POSITIONS),
        precision: z.string().max(POSITION_PRECISION_MAX_LENGTH),
      }),
    )
    .max(COURT_OF_CASSATION_POSITIONS.length)
    .nullish(),
  publishedOn: typedDateSchema.nullish(),
  /** the president by default: only a call of the Cour de cassation offers another */
  signatory: z.enum(CALL_FOR_APPLICATIONS_SIGNATORIES).nullish(),
});

export class GenerateCallForApplicationsDocumentDto extends createZodDto(callForApplicationsDocumentForm) {}

export class UpdateCallForApplicationsDocumentDto extends createZodDto(callForApplicationsDocumentForm) {}

export class ChangeCallForApplicationsDocumentRecipientsDto extends createZodDto(
  z.object({
    /** the offices left out keep their civility */
    recipients: z
      .array(z.object({ civility: z.enum(GenderEnum), office: z.enum(RECIPIENT_OFFICES) }))
      .max(RECIPIENT_OFFICES.length)
      .refine(
        (recipients) => new Set(recipients.map(({ office }) => office)).size === recipients.length,
        "Une fonction ne peut figurer qu'une fois",
      ),
  }),
) {}

export class AddCallForApplicationsAttachmentsDto extends createZodDto(
  z.object({
    files: z.preprocess((x) => ([] as unknown[]).concat(x), attachmentFiles()),
    form: z.object({
      /** the file the new one replaces, as the user was warned of it */
      replacedFileId: z.uuid().nullish(),
      type: z.enum(CALL_FOR_APPLICATIONS_ATTACHMENT_TYPES),
    }),
  }),
) {}
