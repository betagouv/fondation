import z from 'zod';

import { writerSchema } from '../../../../utils/user.util';
import { DOC_ISSUES_PROPOSITION } from '../../shared/domain/doc-issue-proposition';

import { PROCES_VERBAL_NOTE_OUTDATED_BY } from './proces-verbal-types';

const AbstractDocBlock = z.object({
  edited: z.boolean(),
  generatedHtml: z.string().optional(),
  outdated: z.boolean(),
  weight: z.number().int().gte(0),
});

const AbstractHtmlBlock = z.object({ ...AbstractDocBlock.shape, html: z.string() });

const BlockIntroSchema = z.object({
  ...AbstractHtmlBlock.shape,
  kind: z.literal('intro'),
});

const BlockSectionTitleSchema = z.object({
  ...AbstractDocBlock.shape,
  issue: z.enum(DOC_ISSUES_PROPOSITION),
  kind: z.literal('section-title'),
  text: z.string(),
});

const BlockSectionIntroSchema = z.object({
  ...AbstractHtmlBlock.shape,
  issue: z.enum(DOC_ISSUES_PROPOSITION),
  kind: z.literal('section-intro'),
});

/** the slot under the proposition, shared by the déport sentence and the text written in the procès-verbal */
export const ProcesVerbalPropositionNoteSchema = z.object({
  editedAt: z.iso.datetime().nullable(),
  editedBy: writerSchema,
  /** null without déport */
  generatedHtml: z.string().nullable(),
  /** null when nothing is printed */
  html: z.string().nullable(),
  outdatedBy: z.enum(PROCES_VERBAL_NOTE_OUTDATED_BY).nullable(),
});

export type ProcesVerbalPropositionNote = z.infer<typeof ProcesVerbalPropositionNoteSchema>;

const BlockPropositionSchema = z.object({
  ...AbstractHtmlBlock.shape,
  editedAt: z.iso.datetime().nullable(),
  editedBy: writerSchema,
  /** the text comes from the ordre du jour, so the procès-verbal is not the one to credit for it */
  fromOrdreDuJour: z.boolean(),
  kind: z.literal('proposition'),
  name: z.string(),
  note: ProcesVerbalPropositionNoteSchema,
  ordreDuJourEditedAt: z.iso.datetime().nullable(),
  ordreDuJourEditedBy: writerSchema,
  /** the sentence the ordre du jour carries today, offered when the two documents part ways */
  ordreDuJourHtml: z.string().nullable(),
  /** the one place its sentence is written */
  ordreDuJourId: z.string().nullable(),
  propositionId: z.string().nullable(),
});

const BlockConclusionSchema = z.object({
  ...AbstractHtmlBlock.shape,
  kind: z.literal('conclusion'),
});

export const DocBlockSchema = z.discriminatedUnion('kind', [
  BlockIntroSchema,
  BlockSectionTitleSchema,
  BlockSectionIntroSchema,
  BlockPropositionSchema,
  BlockConclusionSchema,
]);

export type DocBlock = z.infer<typeof DocBlockSchema>;
