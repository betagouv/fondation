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
import { FONCTIONS_DES_DESTINATAIRES } from '../domain/appel-a-candidatures-destinataires';
import {
  APPEL_A_CANDIDATURES_DOCUMENT_STATUSES,
  APPEL_A_CANDIDATURES_SIGNATAIRES,
} from '../domain/appel-a-candidatures-document';
import { APPEL_A_CANDIDATURES_PERIODS } from '../domain/appel-a-candidatures-period';
import { APPEL_A_CANDIDATURES_SORTABLE_COLUMNS } from '../domain/appel-a-candidatures-sorting';
import { COUR_DE_CASSATION_CHAMBRES } from '../domain/cour-de-cassation-chambre';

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
export const changedTargetSchema = z.object({ label: z.string() });
export const targetFonctionSchema = z.object({ id: z.enum(COUR_DE_CASSATION_FONCTIONS), label: z.string() });
export const courDeCassationChambreSchema = z.object({
  id: z.enum(COUR_DE_CASSATION_CHAMBRES),
  label: z.string(),
});
export const targetPosteSchema = z.object({
  adaptsLignesDirectricesDeGestion: z.boolean(),
  chambre: courDeCassationChambreSchema.nullable(),
  fonction: targetFonctionSchema,
  id: z.uuid(),
  label: z.string(),
  posteProfileId: z.uuid().nullable(),
  precision: z.string().nullable(),
  precisionLabel: z.string().nullable(),
  profiled: z.boolean(),
  /** the label without "(profilé)", which a badge tells */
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
  canChange: z.boolean(),
  canChangeType: z.boolean(),
  canDelete: z.boolean(),
  canGenerateDocument: z.boolean(),
  /** false on an unpublished appel that never received a candidature: the block of candidatures explains why it is empty */
  canListCandidatures: z.boolean(),
  canPublish: z.boolean(),
  changeNeedsConfirmation: z.boolean(),
  comment: z.string().nullable(),
  createdOn: dateOnlyJsonSchema,
  deadline: dateOnlyJsonSchema.nullable(),
  deletionRefusal: z.string().nullable(),
  document: z
    .object({
      editNeedsConfirmation: z.boolean(),
      /** false for an appel signed without a generated document: it has neither text nor preview */
      isGenerated: z.boolean(),
      signedVersionOutdated: z.boolean(),
      status: appelACandidaturesDocumentStatusSchema,
      summary: z.string(),
      typeChangeDiscardsText: z.boolean(),
    })
    .nullable(),
  documentMetadataRequired: z.boolean(),
  history: z.array(
    z.object({
      action: z.enum(APPEL_A_CANDIDATURES_ACTIONS),
      at: z.iso.datetime(),
      by: writerSchema,
      changes: z.array(
        z.object({
          change: appelACandidaturesFieldChangeSchema,
          label: z.string(),
          /** null when the sentence names them */
          targets: z.array(changedTargetSchema).nullable(),
        }),
      ),
    }),
  ),
  id: z.uuid(),
  /** the latest update (null for an appel only created) */
  lastUpdate: lastChangeSchema.nullable(),
  lignesDirectricesDeGestionAdaptations: z.array(targetJuridictionSchema),
  lignesDirectricesDeGestionCheckRequired: z.boolean(),
  publicationRefusal: z.string().nullable(),
  published: lastChangeSchema.nullable(),
  publishedOn: dateOnlyJsonSchema.nullable(),
  status: appelACandidaturesStatusSchema,
  targetJuridictions: z.array(targetJuridictionSchema),
  targetJuridictionTypes: z.array(targetJuridictionTypeSchema),
  targetLabel: z.string(),
  targetPostes: z.array(targetPosteSchema),
  type: appelACandidaturesTypeSchema,
  typeChangeRefusal: z.string().nullable(),
  typeInSentence: z.string(),
});

/** every field of the form: an update replaces them all */
const appelACandidaturesForm = z.object({
  comment: z.string().max(COMMENT_MAX_LENGTH).nullish(),
  deadline: typedDateSchema.nullish(),
  lignesDirectricesDeGestionAdaptations: z.array(z.string().max(100)).max(500).nullish(),
  publishedOn: typedDateSchema.nullish(),
  targetJuridictions: z.array(z.string().max(100)).max(500).nullish(),
  /** all of them when absent */
  targetJuridictionTypes: z
    .array(z.enum(TARGET_JURIDICTION_TYPES))
    .max(TARGET_JURIDICTION_TYPES.length)
    .nullish(),
  targetPostes: z
    .array(
      z.object({
        adaptsLignesDirectricesDeGestion: z.boolean(),
        /** required for a président de chambre and ignored for another fonction */
        chambre: z.enum(COUR_DE_CASSATION_CHAMBRES).nullish(),
        fonction: z.enum(COUR_DE_CASSATION_FONCTIONS),
        /** absent for a new line */
        id: z.uuid().nullish(),
        /** null adds the poste with its precision and absent keeps the one of the line */
        posteProfileId: z.uuid().nullish(),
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

const appelACandidaturesDocumentForm = z.object({
  date: typedDateSchema,
  deadline: typedDateSchema.nullish(),
  /** those left out keep their own */
  precisions: z
    .array(z.object({ id: z.uuid(), precision: z.string().max(POSTE_PRECISION_MAX_LENGTH) }))
    .max(TARGET_POSTES_MAX)
    .nullish(),
  publishedOn: typedDateSchema.nullish(),
  signataire: z.enum(APPEL_A_CANDIDATURES_SIGNATAIRES).nullish(),
});

export class GenerateAppelACandidaturesDocumentDto extends createZodDto(appelACandidaturesDocumentForm) {}

export class UpdateAppelACandidaturesDocumentDto extends createZodDto(appelACandidaturesDocumentForm) {}

export class ChangeAppelACandidaturesDocumentDestinatairesDto extends createZodDto(
  z.object({
    /** the fonctions left out keep their civility */
    destinataires: z
      .array(z.object({ civility: z.enum(GenderEnum), fonction: z.enum(FONCTIONS_DES_DESTINATAIRES) }))
      .max(FONCTIONS_DES_DESTINATAIRES.length)
      .refine(
        (destinataires) =>
          new Set(destinataires.map(({ fonction }) => fonction)).size === destinataires.length,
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
