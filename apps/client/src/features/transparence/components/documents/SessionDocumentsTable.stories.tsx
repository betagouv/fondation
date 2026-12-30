import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { sessionDocsHandlers, sgAuthHandlers } from '@/shared/storybook/msw.handlers';
import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import { ToastProvider } from '@/shared/ui/toast';
import type { PlainDateOnly } from '@/utils/date-only.util';

import { DocActionDetails } from './DocActionDetails';
import { NewProcesVerbalButton } from './NewProcesVerbalButton';
import {
  groupSessionDocuments,
  type OrdreDuJourDocument,
  type ProcesVerbalDocument,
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
  const procesVerbalId = props.procesVerbalId ?? null;

  return {
    createdAt: '2026-08-20T09:00:00.000Z',
    createdBy: CAMILLE,
    draftChangesBy: null,
    draftUpdate: null,
    name: fileName('ODJ', props.meetingDate),
    noticesDeRestitution: [],
    outdated: false,
    // an ordre du jour never validated has nothing to restituer yet
    procesVerbalId,
    procesVerbalReadiness: procesVerbalId ? null : { status: 'READY' },
    restitution: props.status === 'DRAFT' ? null : { status: 'A_RESTITUER' },
    status: 'VALIDATED',
    type: 'ordreDuJour',
    validatedAt: '2026-08-21T14:30:00.000Z',
    validatedBy: LUCAS,
    ...props,
  };
}

function aProcesVerbal(
  props: Pick<ProcesVerbalDocument, 'id' | 'meetingDate'> & Partial<ProcesVerbalDocument>,
): ProcesVerbalDocument {
  return {
    createdAt: '2026-09-01T09:00:00.000Z',
    createdBy: LUCAS,
    draftChangesBy: null,
    draftUpdate: null,
    name: fileName('PV', props.meetingDate),
    outdated: false,
    status: 'VALIDATED',
    type: 'procesVerbal',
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

const RESTITUE = {
  restitution: {
    by: LUCAS,
    date: { day: 24, month: 9, year: 2026 },
    endTime: { hours: 11, minutes: 30, seconds: 0 },
    noticeDeRestitutionId: 'notice-24-09',
    status: 'RESTITUE',
  },
} satisfies Partial<OrdreDuJourDocument>;

const DOCS: SessionDocument[] = [
  anOrdreDuJour({ id: 'ordreDuJour-30-09', meetingDate: { day: 30, month: 9, year: 2026 } }),
  anOrdreDuJour({
    id: 'ordreDuJour-29-09',
    meetingDate: { day: 29, month: 9, year: 2026 },
    procesVerbalReadiness: {
      propositionsWithoutOutcome: 2,
      propositionsWithoutRapporteur: 1,
      propositionsWithUnpublishedRapporteur: 0,
      status: 'INCOMPLETE',
    },
  }),
  anOrdreDuJour({
    id: 'ordreDuJour-28-09',
    meetingDate: { day: 28, month: 9, year: 2026 },
    procesVerbalReadiness: { status: 'NEVER_PUBLISHED' },
  }),
  anOrdreDuJour({
    ...RESTITUE,
    id: 'ordre-du-jour-pp',
    meetingDate: { day: 23, month: 9, year: 2026 },
    procesVerbalId: 'pv-23-09',
  }),
  anOrdreDuJour({
    id: 'ordre-du-jour-rmbl',
    meetingDate: { day: 23, month: 9, year: 2026 },
    name: fileName('ODJ', { day: 23, month: 9, year: 2026 }, 'RMBL'),
  }),
  aProcesVerbal({ id: 'pv-23-09', meetingDate: { day: 23, month: 9, year: 2026 } }),
  anOrdreDuJour({
    draftChangesBy: 'PERSON',
    draftUpdate: { at: '2026-09-22T17:40:00.000Z', by: CAMILLE, causes: [], origin: 'PERSON' },
    id: 'ordreDuJour-16-09',
    meetingDate: { day: 16, month: 9, year: 2026 },
    procesVerbalId: 'pv-16-09',
  }),
  aProcesVerbal({ id: 'pv-16-09', meetingDate: { day: 16, month: 9, year: 2026 }, outdated: true }),
  anOrdreDuJour({ ...DRAFT, id: 'ordreDuJour-09-09', meetingDate: { day: 9, month: 9, year: 2026 } }),
  anOrdreDuJour({
    id: 'ordreDuJour-02-09',
    meetingDate: { day: 2, month: 9, year: 2026 },
    outdated: true,
    procesVerbalId: 'pv-02-09',
  }),
  aProcesVerbal({ ...DRAFT, id: 'pv-02-09', meetingDate: { day: 2, month: 9, year: 2026 } }),
];

const CHANGES_IN_PROGRESS = {
  draftChangesBy: 'PERSON',
  draftUpdate: { at: '2026-09-22T17:40:00.000Z', by: CAMILLE, causes: [], origin: 'PERSON' },
} satisfies Partial<SessionDocument>;

function aMeeting(index: number): SessionDocument[] {
  const meetingDate = { day: 25 - index, month: 9, year: 2026 };
  const ordreDuJour = { id: `ordreDuJour-${index}`, meetingDate };
  const procesVerbal = { id: `pv-${index}`, meetingDate };
  const withProcesVerbal = { ...ordreDuJour, procesVerbalId: procesVerbal.id };

  switch (index % 8) {
    case 0:
      return [anOrdreDuJour(ordreDuJour)];
    case 1:
      return [anOrdreDuJour({ ...withProcesVerbal, ...RESTITUE }), aProcesVerbal(procesVerbal)];
    case 2:
      return [
        anOrdreDuJour({ ...withProcesVerbal, ...CHANGES_IN_PROGRESS }),
        aProcesVerbal({ ...procesVerbal, outdated: true }),
      ];
    case 3:
      return [anOrdreDuJour({ ...ordreDuJour, ...DRAFT })];
    case 4:
      return [
        anOrdreDuJour({ ...withProcesVerbal, outdated: true }),
        aProcesVerbal({ ...procesVerbal, ...DRAFT }),
      ];
    case 5:
      return [
        anOrdreDuJour({
          ...ordreDuJour,
          procesVerbalReadiness: {
            propositionsWithoutOutcome: 3,
            propositionsWithoutRapporteur: 0,
            propositionsWithUnpublishedRapporteur: 0,
            status: 'INCOMPLETE',
          },
        }),
      ];
    case 6:
      return [
        anOrdreDuJour(withProcesVerbal),
        aProcesVerbal({
          ...procesVerbal,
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
        anOrdreDuJour({ ...withProcesVerbal, ...CHANGES_IN_PROGRESS }),
        aProcesVerbal({ ...procesVerbal, ...CHANGES_IN_PROGRESS }),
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
            newProcesVerbal={(ordreDuJour) =>
              props.isArchived ? null : (
                <NewProcesVerbalButton ordreDuJour={ordreDuJour} sessionId={SESSION_ID} />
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
