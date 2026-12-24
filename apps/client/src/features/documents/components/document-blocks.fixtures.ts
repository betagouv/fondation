import { DOCUMENT_VALIDATION } from '@/shared/storybook/document-lifecycles.fixtures';
import { STORY_AUTHORS } from '@/shared/storybook/story-users';
import type { DetailedOrdreDuJourDocumentBlocksDto, DetailedOfficialReportDocumentDto } from '@api/types';

type OrdreDuJourBlock = DetailedOrdreDuJourDocumentBlocksDto['blocks'][number];
type OfficialReportBlock = DetailedOfficialReportDocumentDto['blocks'][number];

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
    reporters: string[];
    weight: number;
  },
): OrdreDuJourBlock {
  return {
    ...(props.rewritten ? EDITION : NO_EDITION),
    edited: props.rewritten,
    generatedHtml: props.generatedHtml,
    html: props.rewritten ? props.html : props.generatedHtml,
    id: props.id,
    kind: 'file',
    nominationFileId: `file-${props.id}`,
    // the reporters changed since the rewrite
    outdated: props.rewritten && props.outdated,
    reporters: props.reporters,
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
      reporters: ['MME Rosalind FRANKLIN'],
      rewritten: false,
      weight: 0,
    }),
    ordreDuJourBlock({
      ...state,
      generatedHtml: `${GERMAIN}, au rapport de MME Ada LOVELACE.`,
      html: `${GERMAIN}, au rapport de MME Barbara McCLINTOCK.`,
      id: '2',
      reporters: ['MME Ada LOVELACE'],
      weight: 1,
    }),
    ordreDuJourBlock({
      ...state,
      generatedHtml: `${PEREY}.`,
      html: `${PEREY_REWRITTEN}.`,
      id: '3',
      reporters: [],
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

type OfficialReportNoteOutdatedBy = NonNullable<
  Extract<OfficialReportBlock, { kind: 'file' }>['note']['outdatedBy']
>;

const NO_NOTE = { ...NO_EDITION, generatedHtml: null, html: null, outdatedBy: null };
const RECUSAL_OF_ONE =
  "<p><em>Étant précisé que M.&nbsp;Paul&nbsp;FORGET n'a pas délibéré ni procédé aux actes préparatoires relatifs à cette proposition de nomination.</em></p>";
const RECUSAL_OF_TWO =
  "<p><em>Étant précisé que M.&nbsp;Paul&nbsp;FORGET et Mme&nbsp;Anne&nbsp;DUPONT n'ont pas délibéré ni procédé aux actes préparatoires relatifs à cette proposition de nomination.</em></p>";
const RECUSAL_OF_ONE_RENAMED = RECUSAL_OF_ONE.replace('M.&nbsp;Paul', 'M.&nbsp;le&nbsp;Bâtonnier');

/**
 * with `outdated`, the mention was rewritten by hand before a second member recused (`RECUSAL`) or
 * before the recused member was renamed (`DESIGNATION`)
 */
function recusalNote(
  state: BlocksState & { noteOutdatedBy?: OfficialReportNoteOutdatedBy; recusal?: boolean },
) {
  if (!state.recusal) return NO_NOTE;
  if (!state.outdated) {
    return { ...NO_EDITION, generatedHtml: RECUSAL_OF_TWO, html: RECUSAL_OF_TWO, outdatedBy: null };
  }

  const outdatedBy = state.noteOutdatedBy ?? 'RECUSAL';
  return {
    ...EDITION,
    generatedHtml: outdatedBy === 'RECUSAL' ? RECUSAL_OF_TWO : RECUSAL_OF_ONE_RENAMED,
    html: RECUSAL_OF_ONE.replace('Paul', 'Paul (bâtonnier)'),
    outdatedBy,
  };
}

export function officialReportBlocks(
  state: BlocksState & { note?: boolean; noteOutdatedBy?: OfficialReportNoteOutdatedBy; recusal?: boolean },
): OfficialReportBlock[] {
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
      kind: 'section-title',
      outcome: 'VALIDATED',
      outdated: false,
      text: 'Propositions validées',
      weight: 1,
    },
    {
      edited: false,
      html: 'Les propositions suivantes ont recueilli un avis favorable.',
      kind: 'section-intro',
      outcome: 'VALIDATED',
      outdated: false,
      weight: 2,
    },
    {
      ...ORDRE_DU_JOUR_SOURCE,
      ...NO_EDITION,
      edited: false,
      generatedHtml: `${CURIE}.`,
      html: `${CURIE}.`,
      kind: 'file',
      name: 'MME Marie CURIE',
      nominationFileId: 'file-1',
      note: state.note
        ? { ...NO_NOTE, ...EDITION, html: '<p>MME Marie CURIE a renoncé au délai de convocation.</p>' }
        : NO_NOTE,
      outdated: false,
      weight: 3,
    },
    // rewritten in the ordre du jour: the report follows its sentence
    {
      ...(state.rewritten ? EDITION : NO_EDITION),
      edited: state.rewritten,
      fromOrdreDuJour: state.rewritten,
      generatedHtml: `${GERMAIN}.`,
      html: state.rewritten ? `${GERMAIN_REWRITTEN}.` : `${GERMAIN}.`,
      kind: 'file',
      name: 'MME Sophie GERMAIN',
      nominationFileId: 'file-2',
      note: recusalNote(state),
      ordreDuJourEditedAt: state.rewritten ? DOCUMENT_VALIDATION.at : null,
      ordreDuJourEditedBy: state.rewritten ? DOCUMENT_VALIDATION.by : null,
      ordreDuJourHtml: state.rewritten ? `${GERMAIN_REWRITTEN}.` : `${GERMAIN}.`,
      ordreDuJourId: 'ordreDuJour-1',
      outdated: false,
      weight: 4,
    },
    {
      ...ORDRE_DU_JOUR_SOURCE,
      ...(state.rewritten ? EDITION : NO_EDITION),
      edited: state.rewritten,
      generatedHtml: `${PEREY}.`,
      html: state.rewritten ? `${PEREY_REWRITTEN}.` : `${PEREY}.`,
      kind: 'file',
      name: 'MME Marguerite PEREY',
      nominationFileId: 'file-3',
      note: NO_NOTE,
      outdated: state.rewritten && state.outdated,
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
