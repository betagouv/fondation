import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { sessionDocsHandlers, sgAuthHandlers } from '@/shared/storybook/msw.handlers';
import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import { ToastProvider } from '@/shared/ui/toast';
import type { PlainDateOnly } from '@/utils/date-only.util';

import { DocActionDetails } from './DocActionDetails';
import { NewOfficialReportButton } from './NewOfficialReportButton';
import {
  groupSessionDocuments,
  type OrdreDuJourDocument,
  type OfficialReportDocument,
} from './session-document-groups';
import { SessionDocumentActions } from './SessionDocumentActions';
import { SessionDocumentsTable, type SessionDocument } from './SessionDocumentsTable';

const SESSION_ID = 'session-1';

const CAMILLE = { id: 'user-camille', name: 'Camille Martin' };
const LUCAS = { id: 'user-lucas', name: 'Lucas Bernard' };

function fileName(type: 'ODJ' | 'PV', date: PlainDateOnly, initials = 'PP') {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${type} - ${pad(date.day)}-${pad(date.month)}-${date.year} - ${initials}.pdf`;
}

function anOrdreDuJour(
  props: Pick<OrdreDuJourDocument, 'id' | 'meetingDate'> & Partial<OrdreDuJourDocument>,
): OrdreDuJourDocument {
  const officialReportId = props.officialReportId ?? null;

  return {
    createdAt: '2026-08-20T09:00:00.000Z',
    createdBy: CAMILLE,
    draftChangesBy: null,
    draftUpdate: null,
    name: fileName('ODJ', props.meetingDate),
    officialReportId,
    officialReportReadiness: officialReportId ? null : { status: 'READY' },
    outdated: false,
    // an ordre du jour never validated has nothing to present yet
    presentation: props.status === 'DRAFT' ? null : { status: 'TO_PRESENT' },
    presentationPlans: [],
    status: 'VALIDATED',
    type: 'ordreDuJour',
    validatedAt: '2026-08-21T14:30:00.000Z',
    validatedBy: LUCAS,
    ...props,
  };
}

function anOfficialReport(
  props: Pick<OfficialReportDocument, 'id' | 'meetingDate'> & Partial<OfficialReportDocument>,
): OfficialReportDocument {
  return {
    createdAt: '2026-09-01T09:00:00.000Z',
    createdBy: LUCAS,
    draftChangesBy: null,
    draftUpdate: null,
    name: fileName('PV', props.meetingDate),
    outdated: false,
    status: 'VALIDATED',
    type: 'officialReport',
    validatedAt: '2026-09-02T16:00:00.000Z',
    validatedBy: CAMILLE,
    ...props,
  };
}

const DRAFT = {
  draftChangesBy: 'PERSON',
  draftUpdate: { at: '2026-09-24T10:15:00.000Z', by: LUCAS, causes: [], origin: 'PERSON' },
  status: 'DRAFT',
  validatedAt: null,
  validatedBy: null,
} satisfies Partial<SessionDocument>;

const PRESENTED = {
  presentation: {
    by: LUCAS,
    date: { day: 24, month: 9, year: 2026 },
    endTime: { hours: 11, minutes: 30, seconds: 0 },
    planId: 'plan-24-09',
    status: 'PRESENTED',
  },
} satisfies Partial<OrdreDuJourDocument>;

const DOCS: SessionDocument[] = [
  anOrdreDuJour({ id: 'ordreDuJour-30-09', meetingDate: { day: 30, month: 9, year: 2026 } }),
  anOrdreDuJour({
    id: 'ordreDuJour-29-09',
    meetingDate: { day: 29, month: 9, year: 2026 },
    officialReportReadiness: {
      filesWithoutOutcome: 2,
      filesWithoutRapporteur: 1,
      filesWithUnpublishedRapporteur: 0,
      status: 'INCOMPLETE',
    },
  }),
  anOrdreDuJour({
    id: 'ordreDuJour-28-09',
    meetingDate: { day: 28, month: 9, year: 2026 },
    officialReportReadiness: { status: 'NEVER_PUBLISHED' },
  }),
  anOrdreDuJour({
    ...PRESENTED,
    id: 'ordre-du-jour-pp',
    meetingDate: { day: 23, month: 9, year: 2026 },
    officialReportId: 'pv-23-09',
  }),
  anOrdreDuJour({
    id: 'ordre-du-jour-rmbl',
    meetingDate: { day: 23, month: 9, year: 2026 },
    name: fileName('ODJ', { day: 23, month: 9, year: 2026 }, 'RMBL'),
  }),
  anOfficialReport({ id: 'pv-23-09', meetingDate: { day: 23, month: 9, year: 2026 } }),
  anOrdreDuJour({
    draftChangesBy: 'PERSON',
    draftUpdate: { at: '2026-09-22T17:40:00.000Z', by: CAMILLE, causes: [], origin: 'PERSON' },
    id: 'ordreDuJour-16-09',
    meetingDate: { day: 16, month: 9, year: 2026 },
    officialReportId: 'pv-16-09',
  }),
  anOfficialReport({ id: 'pv-16-09', meetingDate: { day: 16, month: 9, year: 2026 }, outdated: true }),
  anOrdreDuJour({ ...DRAFT, id: 'ordreDuJour-09-09', meetingDate: { day: 9, month: 9, year: 2026 } }),
  anOrdreDuJour({
    id: 'ordreDuJour-02-09',
    meetingDate: { day: 2, month: 9, year: 2026 },
    officialReportId: 'pv-02-09',
    outdated: true,
  }),
  anOfficialReport({ ...DRAFT, id: 'pv-02-09', meetingDate: { day: 2, month: 9, year: 2026 } }),
];

const CHANGES_IN_PROGRESS = {
  draftChangesBy: 'PERSON',
  draftUpdate: { at: '2026-09-22T17:40:00.000Z', by: CAMILLE, causes: [], origin: 'PERSON' },
} satisfies Partial<SessionDocument>;

function aMeeting(index: number): SessionDocument[] {
  const meetingDate = { day: 25 - index, month: 9, year: 2026 };
  const ordreDuJour = { id: `ordreDuJour-${index}`, meetingDate };
  const officialReport = { id: `pv-${index}`, meetingDate };
  const reported = { ...ordreDuJour, officialReportId: officialReport.id };

  switch (index % 8) {
    case 0:
      return [anOrdreDuJour(ordreDuJour)];
    case 1:
      return [anOrdreDuJour({ ...reported, ...PRESENTED }), anOfficialReport(officialReport)];
    case 2:
      return [
        anOrdreDuJour({ ...reported, ...CHANGES_IN_PROGRESS }),
        anOfficialReport({ ...officialReport, outdated: true }),
      ];
    case 3:
      return [anOrdreDuJour({ ...ordreDuJour, ...DRAFT })];
    case 4:
      return [
        anOrdreDuJour({ ...reported, outdated: true }),
        anOfficialReport({ ...officialReport, ...DRAFT }),
      ];
    case 5:
      return [
        anOrdreDuJour({
          ...ordreDuJour,
          officialReportReadiness: {
            filesWithoutOutcome: 3,
            filesWithoutRapporteur: 0,
            filesWithUnpublishedRapporteur: 0,
            status: 'INCOMPLETE',
          },
        }),
      ];
    case 6:
      return [
        anOrdreDuJour(reported),
        anOfficialReport({
          ...officialReport,
          draftChangesBy: 'SYSTEM',
          draftUpdate: {
            at: '2026-09-23T08:00:00.000Z',
            by: null,
            causes: ['ORDRE_DU_JOUR_TEXT', 'RAPPORTEURS'],
            origin: 'SYSTEM',
          },
        }),
      ];
    default:
      return [
        anOrdreDuJour({ ...reported, ...CHANGES_IN_PROGRESS }),
        anOfficialReport({ ...officialReport, ...CHANGES_IN_PROGRESS }),
      ];
  }
}

const DOCUMENTS = {
  empty: [],
  everyState: DOCS,
  many: Array.from({ length: 25 }, (_, index) => aMeeting(index)).flat(),
} satisfies Record<string, SessionDocument[]>;
type Documents = keyof typeof DOCUMENTS;

const setIsActing = fn().mockName('setIsActing');

function SessionDocumentsTableStory(props: { documents: Documents; isArchived: boolean }) {
  return (
    <StoryQueryClient>
      <ToastProvider>
        <ConfirmModalProvider>
          <SessionDocumentsTable
            actions={(doc) =>
              props.isArchived ? null : (
                <SessionDocumentActions disabled={false} doc={doc} sessionId={SESSION_ID} />
              )
            }
            groups={groupSessionDocuments(DOCUMENTS[props.documents])}
            newOfficialReport={(ordreDuJour) =>
              props.isArchived ? null : (
                <NewOfficialReportButton ordreDuJour={ordreDuJour} sessionId={SESSION_ID} />
              )
            }
            renderName={(doc) => (
              <DocActionDetails disabled={false} doc={doc} sessionId={SESSION_ID} setIsActing={setIsActing} />
            )}
          />
        </ConfirmModalProvider>
      </ToastProvider>
    </StoryQueryClient>
  );
}

const meta = {
  args: { documents: 'everyState', isArchived: false },
  argTypes: { documents: { control: 'inline-radio', options: Object.keys(DOCUMENTS) } },
  beforeEach: ({ msw }) => {
    msw.use(...sgAuthHandlers, ...sessionDocsHandlers);
  },
  component: SessionDocumentsTableStory,
  parameters: { layout: 'padded' },
  title: 'Session/GDS/SessionDocumentsTable',
} satisfies Meta<typeof SessionDocumentsTableStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
