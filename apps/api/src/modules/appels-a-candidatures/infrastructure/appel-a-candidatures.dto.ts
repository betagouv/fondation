import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { COMMENT_MAX_LENGTH } from '../../../utils/comment';
import { dateOnlyJsonSchema, typedDateSchema } from '../../../utils/date-only';
import { listOf } from '../../../utils/query-list';
import { lastChangeSchema, writerSchema } from '../../../utils/user.util';
import { attachmentFiles } from '../../framework/files';
import { createSortableDto } from '../../framework/sorting';
import { COUR_DE_CASSATION_FONCTIONS } from '../../shared/cour-de-cassation-fonction.enum';
import { GenderEnum } from '../../shared/gender.enum';
import {
  APPEL_A_CANDIDATURES_ACTIONS,
  APPEL_A_CANDIDATURES_FIELD_CHANGES,
  APPEL_A_CANDIDATURES_STATUSES,
  APPEL_A_CANDIDATURES_TYPES,
  POSTE_PRECISION_MAX_LENGTH,
  TARGET_JURIDICTION_TYPES,
} from '../domain/appel-a-candidatures';
import { APPEL_A_CANDIDATURES_ATTACHMENT_TYPES } from '../domain/appel-a-candidatures-attachments';
import {
  APPEL_A_CANDIDATURES_DOCUMENT_STATUSES,
  APPEL_A_CANDIDATURES_SIGNATORIES,
} from '../domain/appel-a-candidatures-document';
import { APPEL_A_CANDIDATURES_PERIODS } from '../domain/appel-a-candidatures-period';
import { RECIPIENT_OFFICES } from '../domain/appel-a-candidatures-recipients';
import { APPEL_A_CANDIDATURES_SORTABLE_COLUMNS } from '../domain/appel-a-candidatures-sorting';
import { COUR_DE_CASSATION_CHAMBERS } from '../domain/cour-de-cassation-chamber';

export const appelACandidaturesTypeSchema = z.object({
  id: z.enum(APPEL_A_CANDIDATURES_TYPES),
  label: z.string(),
});
export const appelACandidaturesStatusSchema = z.object({
  id: z.enum(APPEL_A_CANDIDATURES_STATUSES),
  label: z.string(),
});
/** the type puts back in its group a juridiction that the form no longer offers once removed */
export const targetJuridictionSchema = z.object({
  id: z.string(),
  label: z.string(),
  shortLabel: z.string(),
  type: z.enum(TARGET_JURIDICTION_TYPES),
});
export const targetJuridictionTypeSchema = z.object({
  id: z.enum(TARGET_JURIDICTION_TYPES),
  label: z.string(),
});
/** a juridiction or a fonction an update added to the targets of an appel or removed from them */
export const changedTargetSchema = z.object({ label: z.string() });
export const targetFonctionSchema = z.object({ id: z.enum(COUR_DE_CASSATION_FONCTIONS), label: z.string() });
export const courDeCassationChamberSchema = z.object({
  id: z.enum(COUR_DE_CASSATION_CHAMBERS),
  label: z.string(),
});
/** a poste of the Cour de cassation an appel targets: several of a fonction differ by their chamber or their precision */
export const targetPosteSchema = z.object({
  adaptsGuidelines: z.boolean(),
  /** the chamber a chamber president heads (null for another fonction) */
  chamber: courDeCassationChamberSchema.nullable(),
  fonction: targetFonctionSchema,
  /** what the candidatures to this poste name */
  id: z.uuid(),
  /** "Président de la chambre sociale", "Conseiller (profilé)" */
  label: z.string(),
  posteProfileId: z.uuid().nullable(),
  /** the duties of a profiled poste (null for another poste) */
  precision: z.string().nullable(),
  /** "Précision du poste profilé de conseiller" (null for a poste not profiled) */
  precisionLabel: z.string().nullable(),
  profiled: z.boolean(),
  /** "Président de la chambre sociale" or "Conseiller": the label without the profiling that a badge tells */
  title: z.string(),
});
/** an appel targets a few postes of the Cour de cassation: a hundred is far beyond */
const TARGET_POSTES_MAX = 100;
export const appelACandidaturesFieldChangeSchema = z.object({
  id: z.enum(APPEL_A_CANDIDATURES_FIELD_CHANGES),
  label: z.string(),
});
export const appelACandidaturesPeriodSchema = z.object({
  id: z.enum(APPEL_A_CANDIDATURES_PERIODS),
  label: z.string(),
});
export const appelACandidaturesDocumentStatusSchema = z.object({
  id: z.enum(APPEL_A_CANDIDATURES_DOCUMENT_STATUSES),
  label: z.string(),
});
export const appelACandidaturesSchema = z.object({
  activeCandidatureCount: z.number().int(),
  /** whether the user may update the appel */
  canChange: z.boolean(),
  /** whether the form of an update lets the type change: never once the appel is published or received a candidature */
  canChangeType: z.boolean(),
  /** whether the user may delete the appel: never once it received a candidature and only by an administrator once it is published or its document validated */
  canDelete: z.boolean(),
  canGenerateDocument: z.boolean(),
  /** false on an unpublished appel that never received a candidature: the block of candidatures explains why it is empty */
  canListCandidatures: z.boolean(),
  /** once the president signed its document */
  canPublish: z.boolean(),
  changeNeedsConfirmation: z.boolean(),
  /** shown in the form of an update */
  comment: z.string().nullable(),
  createdOn: dateOnlyJsonSchema,
  deadline: dateOnlyJsonSchema.nullable(),
  /** shown on the disabled deletion of an appel the user may change */
  deletionRefusal: z.string().nullable(),
  document: z
    .object({
      /** once published its signed version is online: a change of what it prints has it signed again */
      editNeedsConfirmation: z.boolean(),
      /** false for an appel signed without a generated document: it has neither text nor preview */
      isGenerated: z.boolean(),
      /** the signed version online on the website of the CSM no longer matches the appel until the next one replaces it */
      signedVersionOutdated: z.boolean(),
      status: appelACandidaturesDocumentStatusSchema,
      summary: z.string(),
      typeChangeDiscardsText: z.boolean(),
    })
    .nullable(),
  /** the form of an update requires both dates and the precision of each profiled poste */
  documentMetadataRequired: z.boolean(),
  /** the targeted juridictions for which a specific appel adapts the management guidelines to fill the form of an update */
  guidelinesAdaptations: z.array(targetJuridictionSchema),
  /** what was done to the appel, the latest first: never empty, it holds at least the creation */
  history: z.array(
    z.object({
      action: z.enum(APPEL_A_CANDIDATURES_ACTIONS),
      at: z.iso.datetime(),
      by: writerSchema,
      /** what an update did in the order of the form: each gesture on a list stands alone and the other fields share their verb */
      changes: z.array(
        z.object({
          change: appelACandidaturesFieldChangeSchema,
          /** what the sentence names after the verb: one or more fields with their values or the items of a list */
          label: z.string(),
          /** the juridictions or the fonctions too many to name in the sentence (null when the sentence names them) */
          targets: z.array(changedTargetSchema).nullable(),
        }),
      ),
    }),
  ),
  id: z.uuid(),
  /** the latest update (null for an appel only created) */
  lastUpdate: lastChangeSchema.nullable(),
  /** shown beside the signed document of an appel that can no longer be published as it is */
  publicationRefusal: z.string().nullable(),
  published: lastChangeSchema.nullable(),
  publishedOn: dateOnlyJsonSchema.nullable(),
  /** the generation of the document reminds to check the appel that adapts no guidelines */
  guidelinesAdaptationCheckRequired: z.boolean(),
  status: appelACandidaturesStatusSchema,
  /** the juridictions picked to fill the form of an update */
  targetJuridictions: z.array(targetJuridictionSchema),
  /** the heads of the types of juridictions a general appel targets to fill the form of an update */
  targetJuridictionTypes: z.array(targetJuridictionTypeSchema),
  /** what the appel targets as the list shows it */
  targetLabel: z.string(),
  /** the postes of the Cour de cassation picked to fill the form of an update */
  targetPostes: z.array(targetPosteSchema),
  type: appelACandidaturesTypeSchema,
  /** shown on the disabled type in the form of an update (null when the type may still change) */
  typeChangeRefusal: z.string().nullable(),
  /** the type after "l'appel à candidatures" in the sentences that name the appel */
  typeInSentence: z.string(),
});

/** every field of the form: an update replaces them all */
const appelACandidaturesForm = z.object({
  comment: z.string().max(COMMENT_MAX_LENGTH).nullish(),
  deadline: typedDateSchema.nullish(),
  /** the targeted juridictions of a specific appel for which it waives the time in poste the management guidelines ask */
  guidelinesAdaptations: z.array(z.string().max(100)).max(500).nullish(),
  publishedOn: typedDateSchema.nullish(),
  /** the ids of the juridictions in the referential (a few hundred at most) */
  targetJuridictions: z.array(z.string().max(100)).max(500).nullish(),
  /** the types of juridictions whose heads a general appel targets: all of them when absent */
  targetJuridictionTypes: z
    .array(z.enum(TARGET_JURIDICTION_TYPES))
    .max(TARGET_JURIDICTION_TYPES.length)
    .nullish(),
  /** the postes of an appel of the Cour de cassation (one per line of the form) */
  targetPostes: z
    .array(
      z.object({
        adaptsGuidelines: z.boolean(),
        /** required for a chamber president and ignored for another fonction */
        chamber: z.enum(COUR_DE_CASSATION_CHAMBERS).nullish(),
        fonction: z.enum(COUR_DE_CASSATION_FONCTIONS),
        /** the poste as the appel targeted it (absent for a new line) */
        id: z.uuid().nullish(),
        /** a profiled poste of the fonction another appel targeted or null to add it with its precision: absent keeps the poste of the line */
        posteProfileId: z.uuid().nullish(),
        /** the duties of a profiled poste */
        precision: z.string().max(POSTE_PRECISION_MAX_LENGTH).nullish(),
        profiled: z.boolean(),
      }),
    )
    .max(TARGET_POSTES_MAX)
    .nullish(),
  type: z.enum(APPEL_A_CANDIDATURES_TYPES),
});

export class CreateAppelACandidaturesDto extends createZodDto(appelACandidaturesForm) {}

export class UpdateAppelACandidaturesDto extends createZodDto(appelACandidaturesForm) {}

export class ListAppelsACandidaturesDto extends createSortableDto(
  z.object({
    period: z.enum(APPEL_A_CANDIDATURES_PERIODS),
    sortBy: z.enum(APPEL_A_CANDIDATURES_SORTABLE_COLUMNS).optional(),
    statuses: listOf(z.enum(APPEL_A_CANDIDATURES_STATUSES)),
    types: listOf(z.enum(APPEL_A_CANDIDATURES_TYPES)),
    years: listOf(
      z
        .string()
        .regex(/^\d{4}$/)
        .transform(Number),
    ),
  }),
) {}

/** the dates the user checked before confirming: the appel is refused if they changed since */
export class PublishAppelACandidaturesDto extends createZodDto(
  z.object({ deadline: typedDateSchema, publishedOn: typedDateSchema }),
) {}

export class CreatedAppelACandidaturesDto extends createZodDto(z.object({ id: z.uuid() })) {}

/** the publication and the deadline are those of the appel */
const appelACandidaturesDocumentForm = z.object({
  date: typedDateSchema,
  deadline: typedDateSchema.nullish(),
  /** the precision by id of the profiled postes that the document prints: those left out keep their own */
  precisions: z
    .array(z.object({ id: z.uuid(), precision: z.string().max(POSTE_PRECISION_MAX_LENGTH) }))
    .max(TARGET_POSTES_MAX)
    .nullish(),
  publishedOn: typedDateSchema.nullish(),
  /** the president by default: only an appel of the Cour de cassation offers another */
  signatory: z.enum(APPEL_A_CANDIDATURES_SIGNATORIES).nullish(),
});

export class GenerateAppelACandidaturesDocumentDto extends createZodDto(appelACandidaturesDocumentForm) {}

export class UpdateAppelACandidaturesDocumentDto extends createZodDto(appelACandidaturesDocumentForm) {}

export class ChangeAppelACandidaturesDocumentRecipientsDto extends createZodDto(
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

export class AddAppelACandidaturesAttachmentsDto extends createZodDto(
  z.object({
    files: z.preprocess((x) => ([] as unknown[]).concat(x), attachmentFiles()),
    form: z.object({
      /** the file the new one replaces, as the user was warned of it */
      replacedFileId: z.uuid().nullish(),
      type: z.enum(APPEL_A_CANDIDATURES_ATTACHMENT_TYPES),
    }),
  }),
) {}
