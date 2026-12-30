import { DocInvalidation } from '../../shared/domain/doc-invalidation';
import { DocPropositionOutcomeEnum } from '../../shared/domain/doc-proposition-outcome';
import { NamedMembre } from '../../shared/domain/named-membre';

import { ProcesVerbalMembresList } from './proces-verbal-membre-list';
import { ProcesVerbalOrdreDuJour } from './proces-verbal-ordre-du-jour';
import { ProcesVerbalPresidentDeSeance } from './proces-verbal-president-de-seance';
import { ProcesVerbalSecretaireDeSeance } from './proces-verbal-secretaire-de-seance';
import { ProcesVerbalSessionMeeting } from './proces-verbal-session-meeting';

export const PROCES_VERBAL_NOTE_STATUSES = ['GENERATED', 'EDITED', 'REMOVED'] as const;
export type ProcesVerbalNoteStatus = (typeof PROCES_VERBAL_NOTE_STATUSES)[number];

export const PROCES_VERBAL_NOTE_OUTDATED_BY = ['DEPORT', 'DESIGNATION'] as const;
/** what changed since the slot was written or emptied by hand: who is déporté, or only how one is named */
export type ProcesVerbalNoteOutdatedBy = (typeof PROCES_VERBAL_NOTE_OUTDATED_BY)[number];

export type UpdateProcesVerbalCommand = {
  authorId: string;
  procesVerbal: {
    hasRenunciation: boolean;
    membres: ProcesVerbalMembresList;
    ordreDuJour: ProcesVerbalOrdreDuJour;
    presidentDeSeance: ProcesVerbalPresidentDeSeance;
    propositions: readonly {
      membresDeportes: readonly NamedMembre[];
      outcome: { comment: string | null; value: DocPropositionOutcomeEnum };
      propositionId: string;
      rapporteurs: readonly NamedMembre[];
    }[];
    representantDsjId: bigint;
    secretaireDeSeance: ProcesVerbalSecretaireDeSeance;
    sessionMeeting: ProcesVerbalSessionMeeting;
  };
};

export type InvalidateProcesVerbalCommand = { id: string } & (
  | Extract<DocInvalidation, { type: 'SessionDateUpdated' | 'OrdreDuJourDateUpdated' }>
  | {
      type: 'PropositionsOutcomeUpdated';
      payload: {
        propositions: readonly {
          outcome: { value: DocPropositionOutcomeEnum; comment: string | null };
          propositionId: string;
        }[];
      };
    }
  | {
      type: 'OrdreDuJourPropositionsUpdated';
      payload: {
        propositions: readonly {
          propositionId: string;
          membresDeportes: readonly NamedMembre[];
          rapporteurs: readonly NamedMembre[];
          outcome: { value: DocPropositionOutcomeEnum; comment: string | null };
        }[];
      };
    }
  | {
      type: 'PropositionsRapporteursUpdated';
      payload: {
        propositions: readonly { propositionId: string; rapporteurs: readonly NamedMembre[] }[];
      };
    }
  | {
      /** how a membre is printed changed: their name, or their titre de déport */
      type: 'MembreRenamed';
      payload: {
        change: 'NAME' | 'TITRE_DE_DEPORT';
        propositions: readonly {
          membresDeportes: readonly NamedMembre[];
          propositionId: string;
          rapporteurs: readonly NamedMembre[];
        }[];
        userId: string;
      };
    }
  | {
      type: 'PropositionsDeportsUpdated';
      payload: {
        propositions: readonly { membresDeportes: readonly NamedMembre[]; propositionId: string }[];
      };
    }
  | {
      type: 'OrdreDuJourPropositionBlockEdited';
      payload: { propositionId: string };
    }
);

type ProcesVerbalSnapshotDiffStatus = 'OUTDATED' | 'NOOP';
export type ProcesVerbalSnapshotDiff = {
  hasAny: boolean;
  intro: ProcesVerbalSnapshotDiffStatus;
  conclusion: ProcesVerbalSnapshotDiffStatus;
  propositions: readonly (
    | { action: 'noop' }
    | {
        /** `outdate` flags a block written by hand, `update` settles a generated one, `rename` lets the names a
         * block written by hand will print once given back to the template follow, leaving its flag as it is */
        action: 'outdate' | 'rename' | 'update';
        propositionId: string;
        rapporteurs: readonly NamedMembre[] | undefined;
        outcome: DocPropositionOutcomeEnum | undefined;
        outcomeComment: string | null | undefined;
      }
    | ({
        /** `follow`: the sentence reads the new déport, `outdate`: the hand-written slot is flagged,
         * `generate`: a removal with nothing left to hide gives the slot back to the sentence,
         * `keep`: the slot stays empty, only the names it would bring back follow */
        action: 'updateDeports';
        membresDeportes: readonly NamedMembre[];
        propositionId: string;
      } & (
        | { note: 'follow' | 'generate' | 'keep' }
        | { note: 'outdate'; outdatedBy: ProcesVerbalNoteOutdatedBy }
      ))
    | {
        action: 'create';
        propositionId: string;
      }
    | {
        action: 'delete';
        propositionId: string;
      }
  )[];
};
