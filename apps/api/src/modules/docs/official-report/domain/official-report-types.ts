import { DocInvalidation } from '../../shared/domain/doc-invalidation';
import { DocNominationFileOutcomeEnum } from '../../shared/domain/doc-nomination-file-outcome';
import { NamedMember } from '../../shared/domain/named-member';

import { OfficialReportMembersList } from './official-report-member-list';
import { OfficialReportOrdreDuJour } from './official-report-ordre-du-jour';
import { OfficialReportPresidentDeSeance } from './official-report-president-de-seance';
import { OfficialReportSecretaireDeSeance } from './official-report-secretaire-de-seance';
import { OfficialReportSessionMeeting } from './official-report-session-meeting';

export const OFFICIAL_REPORT_NOTE_STATUSES = ['GENERATED', 'EDITED', 'REMOVED'] as const;
export type OfficialReportNoteStatus = (typeof OFFICIAL_REPORT_NOTE_STATUSES)[number];

export const OFFICIAL_REPORT_NOTE_OUTDATED_BY = ['RECUSAL', 'DESIGNATION'] as const;
/** what changed since the slot was written or emptied by hand: who is recused, or only how one is named */
export type OfficialReportNoteOutdatedBy = (typeof OFFICIAL_REPORT_NOTE_OUTDATED_BY)[number];

export type UpdateOfficialReportCommand = {
  authorId: string;
  officialReport: {
    hasRenunciation: boolean;
    justiceDepartmentContactId: bigint;
    ordreDuJour: OfficialReportOrdreDuJour;
    sessionMeeting: OfficialReportSessionMeeting;
    presidentDeSeance: OfficialReportPresidentDeSeance;
    secretaireDeSeance: OfficialReportSecretaireDeSeance;
    members: OfficialReportMembersList;
    files: readonly {
      nominationFileId: string;
      recusedMembers: readonly NamedMember[];
      reporters: readonly NamedMember[];
      outcome: { value: DocNominationFileOutcomeEnum; comment: string | null };
    }[];
  };
};

export type InvalidateOfficialReportCommand = { id: string } & (
  | Extract<DocInvalidation, { type: 'SessionDateUpdated' | 'OrdreDuJourDateUpdated' }>
  | {
      type: 'NominationFilesOutcomeUpdated';
      payload: {
        files: readonly {
          nominationFileId: string;
          outcome: { value: DocNominationFileOutcomeEnum; comment: string | null };
        }[];
      };
    }
  | {
      type: 'OrdreDuJourNominationFilesUpdated';
      payload: {
        files: readonly {
          nominationFileId: string;
          recusedMembers: readonly NamedMember[];
          reporters: readonly NamedMember[];
          outcome: { value: DocNominationFileOutcomeEnum; comment: string | null };
        }[];
      };
    }
  | {
      type: 'NominationFilesReportersUpdated';
      payload: {
        files: readonly { nominationFileId: string; reporters: readonly NamedMember[] }[];
      };
    }
  | {
      /** how a member is printed changed: their name, or the title they get once recused */
      type: 'MemberRenamed';
      payload: {
        files: readonly {
          nominationFileId: string;
          recusedMembers: readonly NamedMember[];
          reporters: readonly NamedMember[];
        }[];
        change: 'NAME' | 'TITRE_DE_DEPORT';
        userId: string;
      };
    }
  | {
      type: 'NominationFilesRecusalsUpdated';
      payload: {
        files: readonly { nominationFileId: string; recusedMembers: readonly NamedMember[] }[];
      };
    }
  | {
      type: 'OrdreDuJourFileBlockEdited';
      payload: { nominationFileId: string };
    }
);

type OfficialReportSnapshotDiffStatus = 'OUTDATED' | 'NOOP';
export type OfficialReportSnapshotDiff = {
  hasAny: boolean;
  intro: OfficialReportSnapshotDiffStatus;
  conclusion: OfficialReportSnapshotDiffStatus;
  files: readonly (
    | { action: 'noop' }
    | {
        /** `outdate` flags a block written by hand, `update` settles a generated one, `rename` lets the names a
         * block written by hand will print once given back to the template follow, leaving its flag as it is */
        action: 'outdate' | 'rename' | 'update';
        nominationFileId: string;
        reporters: readonly NamedMember[] | undefined;
        outcome: DocNominationFileOutcomeEnum | undefined;
        outcomeComment: string | null | undefined;
      }
    | ({
        /** `follow`: the sentence reads the new recusal, `outdate`: the hand-written slot is flagged,
         * `generate`: a removal with nothing left to hide gives the slot back to the sentence,
         * `keep`: the slot stays empty, only the names it would bring back follow */
        action: 'recuse';
        nominationFileId: string;
        recusedMembers: readonly NamedMember[];
      } & (
        | { note: 'follow' | 'generate' | 'keep' }
        | { note: 'outdate'; outdatedBy: OfficialReportNoteOutdatedBy }
      ))
    | {
        action: 'create';
        nominationFileId: string;
      }
    | {
        action: 'delete';
        nominationFileId: string;
      }
  )[];
};
