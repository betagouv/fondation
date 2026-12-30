import { DOCUMENT_VALIDATION } from '@/shared/storybook/document-lifecycles.fixtures';
import { STORY_AUTHORS } from '@/shared/storybook/story-users';
import type { DetailedOrdreDuJourDocumentBlocksDto, DetailedProcesVerbalDocumentDto } from '@api/types';

type OrdreDuJourBlock = DetailedOrdreDuJourDocumentBlocksDto['blocks'][number];
type ProcesVerbalBlock = DetailedProcesVerbalDocumentDto['blocks'][number];

/** what the reader did to the blocks: the API only marks a rewritten block as outdated */
export type BlocksState = { outdated: boolean; rewritten: boolean };

const EDITION = { editedAt: '2026-09-24T14:02:00.000Z', editedBy: STORY_AUTHORS.sg };
const NO_EDITION = { editedAt: null, editedBy: null };

const CURIE =
  '<strong>MME Marie CURIE</strong>, actuellement juge au tribunal judiciaire de Bobigny (G2), au poste de vice-présidente au tribunal judiciaire de Créteil (G3)';
const GERMAIN =
  "<strong>MME Sophie GERMAIN</strong>, actuellement conseillère à la cour d'appel de Douai (G1), au poste de présidente de chambre à la cour d'appel d'Amiens (HH)";
const GERMAIN_REWRITTEN =
  "<strong>MME Sophie GERMAIN</strong>, conseillère à la cour d'appel de Douai, au poste de présidente de chambre à la cour d'appel d'Amiens";
const PEREY =
  '<strong>MME Marguerite PEREY</strong>, actuellement substitute près le tribunal judiciaire de Lille (G2), au poste de première substitute près le tribunal judiciaire de Valenciennes (G3)';
const PEREY_REWRITTEN =
  '<strong>MME Marguerite PEREY</strong>, substitute près le tribunal judiciaire de Lille, au poste de première substitute près le tribunal judiciaire de Valenciennes';

function ordreDuJourBlock(
  props: BlocksState & {
    generatedHtml: string;
    html: string;
    id: string;
    rapporteurs: string[];
    weight: number;
  },
): OrdreDuJourBlock {
  return {
    ...(props.rewritten ? EDITION : NO_EDITION),
    edited: props.rewritten,
    generatedHtml: props.generatedHtml,
    html: props.rewritten ? props.html : props.generatedHtml,
    id: props.id,
    kind: 'proposition',
    // the rapporteurs changed since the rewrite
    outdated: props.rewritten && props.outdated,
    propositionId: `proposition-${props.id}`,
    rapporteurs: props.rapporteurs,
    weight: props.weight,
  };
}

export function ordreDuJourBlocks(state: BlocksState): OrdreDuJourBlock[] {
  return [
    ordreDuJourBlock({
      generatedHtml: `${CURIE}, au rapport de MME Rosalind FRANKLIN.`,
      html: `${CURIE}, au rapport de MME Rosalind FRANKLIN.`,
      id: '1',
      outdated: false,
      rapporteurs: ['MME Rosalind FRANKLIN'],
      rewritten: false,
      weight: 0,
    }),
    ordreDuJourBlock({
      ...state,
      generatedHtml: `${GERMAIN}, au rapport de MME Ada LOVELACE.`,
      html: `${GERMAIN}, au rapport de MME Barbara McCLINTOCK.`,
      id: '2',
      rapporteurs: ['MME Ada LOVELACE'],
      weight: 1,
    }),
    ordreDuJourBlock({
      ...state,
      generatedHtml: `${PEREY}.`,
      html: `${PEREY_REWRITTEN}.`,
      id: '3',
      rapporteurs: [],
      weight: 2,
    }),
  ];
}

const ORDRE_DU_JOUR_SOURCE = {
  fromOrdreDuJour: false,
  ordreDuJourEditedAt: null,
  ordreDuJourEditedBy: null,
  ordreDuJourHtml: null,
  ordreDuJourId: 'ordreDuJour-1',
} as const;

type ProcesVerbalNoteOutdatedBy = NonNullable<
  Extract<ProcesVerbalBlock, { kind: 'proposition' }>['note']['outdatedBy']
>;

const NO_NOTE = { ...NO_EDITION, generatedHtml: null, html: null, outdatedBy: null };
const DEPORT_OF_ONE =
  "<p><em>Étant précisé que M.&nbsp;Paul&nbsp;FORGET n'a pas délibéré ni procédé aux actes préparatoires relatifs à cette proposition de nomination.</em></p>";
const DEPORT_OF_TWO =
  "<p><em>Étant précisé que M.&nbsp;Paul&nbsp;FORGET et Mme&nbsp;Anne&nbsp;DUPONT n'ont pas délibéré ni procédé aux actes préparatoires relatifs à cette proposition de nomination.</em></p>";
const DEPORT_OF_ONE_RENAMED = DEPORT_OF_ONE.replace('M.&nbsp;Paul', 'M.&nbsp;le&nbsp;Bâtonnier');

/**
 * with `outdated`, the mention was rewritten by hand before a second membre déporté (`DEPORT`) or
 * before the membre déporté was renamed (`DESIGNATION`)
 */
function deportNote(state: BlocksState & { deport?: boolean; noteOutdatedBy?: ProcesVerbalNoteOutdatedBy }) {
  if (!state.deport) return NO_NOTE;
  if (!state.outdated) {
    return { ...NO_EDITION, generatedHtml: DEPORT_OF_TWO, html: DEPORT_OF_TWO, outdatedBy: null };
  }

  const outdatedBy = state.noteOutdatedBy ?? 'DEPORT';
  return {
    ...EDITION,
    generatedHtml: outdatedBy === 'DEPORT' ? DEPORT_OF_TWO : DEPORT_OF_ONE_RENAMED,
    html: DEPORT_OF_ONE.replace('Paul', 'Paul (bâtonnier)'),
    outdatedBy,
  };
}

export function procesVerbalBlocks(
  state: BlocksState & { deport?: boolean; note?: boolean; noteOutdatedBy?: ProcesVerbalNoteOutdatedBy },
): ProcesVerbalBlock[] {
  return [
    {
      edited: false,
      generatedHtml: "La commission s'est réunie le 3 mars 2026 sous la présidence de MME Marie CURIE.",
      html: "La commission s'est réunie le 3 mars 2026 sous la présidence de MME Marie CURIE.",
      kind: 'intro',
      outdated: false,
      weight: 0,
    },
    {
      edited: false,
      issue: 'AVIS_CONFORME_OU_FAVORABLE',
      kind: 'section-title',
      outdated: false,
      text: 'Propositions validées',
      weight: 1,
    },
    {
      edited: false,
      html: 'Les propositions suivantes ont recueilli un avis favorable.',
      issue: 'AVIS_CONFORME_OU_FAVORABLE',
      kind: 'section-intro',
      outdated: false,
      weight: 2,
    },
    {
      ...ORDRE_DU_JOUR_SOURCE,
      ...NO_EDITION,
      edited: false,
      generatedHtml: `${CURIE}.`,
      html: `${CURIE}.`,
      kind: 'proposition',
      name: 'MME Marie CURIE',
      note: state.note
        ? { ...NO_NOTE, ...EDITION, html: '<p>MME Marie CURIE a renoncé au délai de convocation.</p>' }
        : NO_NOTE,
      outdated: false,
      propositionId: 'proposition-1',
      weight: 3,
    },
    // rewritten in the ordre du jour: the procès-verbal follows its sentence
    {
      ...(state.rewritten ? EDITION : NO_EDITION),
      edited: state.rewritten,
      fromOrdreDuJour: state.rewritten,
      generatedHtml: `${GERMAIN}.`,
      html: state.rewritten ? `${GERMAIN_REWRITTEN}.` : `${GERMAIN}.`,
      kind: 'proposition',
      name: 'MME Sophie GERMAIN',
      note: deportNote(state),
      ordreDuJourEditedAt: state.rewritten ? DOCUMENT_VALIDATION.at : null,
      ordreDuJourEditedBy: state.rewritten ? DOCUMENT_VALIDATION.by : null,
      ordreDuJourHtml: state.rewritten ? `${GERMAIN_REWRITTEN}.` : `${GERMAIN}.`,
      ordreDuJourId: 'ordreDuJour-1',
      outdated: false,
      propositionId: 'proposition-2',
      weight: 4,
    },
    {
      ...ORDRE_DU_JOUR_SOURCE,
      ...(state.rewritten ? EDITION : NO_EDITION),
      edited: state.rewritten,
      generatedHtml: `${PEREY}.`,
      html: state.rewritten ? `${PEREY_REWRITTEN}.` : `${PEREY}.`,
      kind: 'proposition',
      name: 'MME Marguerite PEREY',
      note: NO_NOTE,
      outdated: state.rewritten && state.outdated,
      propositionId: 'proposition-3',
      weight: 5,
    },
    {
      edited: false,
      generatedHtml: 'La séance est levée à douze heures.',
      html: 'La séance est levée à douze heures.',
      kind: 'conclusion',
      outdated: false,
      weight: 1e6,
    },
  ];
}
