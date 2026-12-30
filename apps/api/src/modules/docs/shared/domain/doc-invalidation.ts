import { DateOnlyJson } from '../../../../utils/date-only';
import { NominationFileOutcomeEnum } from '../../../shared/nomination-file-outcome.enum';

export type DocInvalidation =
  | {
      type: 'SessionDateUpdated';
      payload: { sessionId: string; currentDate: DateOnlyJson; previousDate: DateOnlyJson | null };
    }
  | {
      type: 'OrdreDuJourDateUpdated';
      payload: { currentDate: DateOnlyJson; ordreDuJourId: string; previousDate: DateOnlyJson };
    }
  | {
      type: 'OrdreDuJourPropositionsUpdated';
      payload: { ordreDuJourId: string };
    }
  | {
      type: 'OrdreDuJourValidated';
      payload: { ordreDuJourId: string };
    }
  | {
      /** the ordre du jour's own sentence for a proposition was rewritten, or given back to the template */
      type: 'OrdreDuJourPropositionBlockEdited';
      payload: { ordreDuJourId: string; propositionId: string };
    }
  | {
      /** how a membre is printed changed: their name, or their titre de déport */
      type: 'MembreRenamed';
      payload: { change: 'NAME' | 'TITRE_DE_DEPORT'; userId: string };
    }
  | {
      type: 'PropositionsOutcomeUpdated';
      payload: {
        propositions: readonly {
          comment: string | null;
          outcome: NominationFileOutcomeEnum | null;
          propositionId: string;
        }[];
      };
    }
  | {
      type: 'PropositionsDeportsUpdated';
      payload: { propositionIds: readonly string[]; sessionId: string };
    }
  | {
      type: 'SessionAffectationVersionPublished';
      payload: { sessionId: string; versionId: string };
    };

export type SessionDocInvalidation = Extract<
  DocInvalidation,
  {
    type:
      | 'PropositionsDeportsUpdated'
      | 'PropositionsOutcomeUpdated'
      | 'SessionAffectationVersionPublished'
      | 'SessionDateUpdated';
  }
>;
