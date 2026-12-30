import z from 'zod';

import { writerSchema } from '../../../../utils/user.util';
import { DOC_PROPOSITION_OUTCOMES } from '../../shared/domain/doc-proposition-outcome';

import { PROCES_VERBAL_NOTE_OUTDATED_BY } from './proces-verbal-types';

const AbstractDocBlock = z.object({
  weight: z.number().int().gte(0),
  edited: z.boolean(),
  outdated: z.boolean(),
  generatedHtml: z.string().optional(),
});

const AbstractHtmlBlock = z.object({ ...AbstractDocBlock.shape, html: z.string() });

const BlockIntroSchema = z.object({
  ...AbstractHtmlBlock.shape,
  kind: z.literal('intro'),
});

const BlockSectionTitleSchema = z.object({
  ...AbstractDocBlock.shape,
  kind: z.literal('section-title'),
  outcome: z.enum(DOC_PROPOSITION_OUTCOMES),
  text: z.string(),
});

const BlockSectionIntroSchema = z.object({
  ...AbstractHtmlBlock.shape,
  outcome: z.enum(DOC_PROPOSITION_OUTCOMES),
  kind: z.literal('section-intro'),
});

/** the slot under the proposition, shared by the déport sentence and the text written in the procès-verbal */
export const ProcesVerbalPropositionNoteSchema = z.object({
  editedAt: z.iso.datetime().nullable(),
  editedBy: writerSchema,
  /** the sentence the proposition's déport gives today, null without déport */
  generatedHtml: z.string().nullable(),
  /** what the procès-verbal prints under the proposition, null when nothing */
  html: z.string().nullable(),
  /** what changed since the slot was written or emptied by hand, null when nothing did */
  outdatedBy: z.enum(PROCES_VERBAL_NOTE_OUTDATED_BY).nullable(),
});

export type ProcesVerbalPropositionNote = z.infer<typeof ProcesVerbalPropositionNoteSchema>;

const BlockPropositionSchema = z.object({
  ...AbstractHtmlBlock.shape,
  kind: z.literal('proposition'),
  propositionId: z.string().nullable(),
  /** the sentence the ordre du jour carries today, offered when the two documents part ways */
  ordreDuJourHtml: z.string().nullable(),
  /** the ordre du jour the proposition comes from, the one place its sentence is written */
  ordreDuJourId: z.string().nullable(),
  ordreDuJourEditedAt: z.iso.datetime().nullable(),
  ordreDuJourEditedBy: writerSchema,
  editedAt: z.iso.datetime().nullable(),
  editedBy: writerSchema,
  /** the text comes from the ordre du jour, so the procès-verbal is not the one to credit for it */
  fromOrdreDuJour: z.boolean(),
  name: z.string(),
  note: ProcesVerbalPropositionNoteSchema,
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
