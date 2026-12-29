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
      type: 'OrdreDuJourNominationFilesUpdated';
      payload: { ordreDuJourId: string };
    }
  | {
      type: 'OrdreDuJourValidated';
      payload: { ordreDuJourId: string };
    }
  | {
      /** the ordre du jour's own sentence for a file was rewritten, or given back to the template */
      type: 'OrdreDuJourFileBlockEdited';
      payload: { nominationFileId: string; ordreDuJourId: string };
    }
  | {
      /** how a membre is printed changed: their name, or their titre de déport */
      type: 'MembreRenamed';
      payload: { change: 'NAME' | 'TITRE_DE_DEPORT'; userId: string };
    }
  | {
      type: 'NominationFilesOutcomeUpdated';
      payload: {
        files: readonly {
          comment: string | null;
          nominationFileId: string;
          outcome: NominationFileOutcomeEnum | null;
        }[];
      };
    }
  | {
      type: 'NominationFilesDeportsUpdated';
      payload: { nominationFileIds: readonly string[]; sessionId: string };
    }
  | {
      type: 'SessionAffectationVersionPublished';
      payload: { sessionId: string; versionId: string };
    };

export type SessionDocInvalidation = Extract<
  DocInvalidation,
  {
    type:
      | 'NominationFilesDeportsUpdated'
      | 'NominationFilesOutcomeUpdated'
      | 'SessionAffectationVersionPublished'
      | 'SessionDateUpdated';
  }
>;
