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
      /** how a member is printed changed: their name, or the title they get once recused */
      type: 'MemberRenamed';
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
      type: 'NominationFilesRecusalsUpdated';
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
      | 'NominationFilesOutcomeUpdated'
      | 'NominationFilesRecusalsUpdated'
      | 'SessionAffectationVersionPublished'
      | 'SessionDateUpdated';
  }
>;
