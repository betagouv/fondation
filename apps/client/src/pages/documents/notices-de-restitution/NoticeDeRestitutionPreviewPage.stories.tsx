import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { generatePath } from 'react-router';

import { noticeDeRestitutionDocument } from '@/features/documents/components/document.fixture';
import { DOCUMENT_VALIDATION } from '@/shared/storybook/document-lifecycles.fixtures';
import { PageStory } from '@/shared/storybook/PageStory';
import { STORY_AUTHORS } from '@/shared/storybook/story-users';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { DetailedNoticeDeRestitutionMetadataDto } from '@api/types';
import { noticeDeRestitutionKeys } from '@queries/ordre-du-jour.queries';

import { NoticeDeRestitutionEditPage } from './NoticeDeRestitutionEditPage';
import { NoticeDeRestitutionPreviewPage } from './NoticeDeRestitutionPreviewPage';

const NOTICE_DE_RESTITUTION_ID = 'notice-1';
const MODES = ['preview', 'edit'] as const;

type Lifecycle = Pick<
  DetailedNoticeDeRestitutionMetadataDto,
  'canEdit' | 'canValidate' | 'draft' | 'hasRestitution' | 'restitution' | 'status' | 'validation'
>;

// a notice is validated once only: no draft over a validated version, unlike the ordre du jour and the procès-verbal
const LIFECYCLES = {
  draft: {
    canEdit: true,
    canValidate: true,
    draft: {
      openedAt: '2026-09-24T07:21:00.000Z',
      openedBy: STORY_AUTHORS.sg,
      systemCauses: [],
      systemUpdatedAt: null,
      updatedAt: '2026-09-24T09:12:00.000Z',
      updatedBy: STORY_AUTHORS.sg,
    },
    hasRestitution: false,
    restitution: null,
    status: 'DRAFT',
    validation: null,
  },
  validated: {
    canEdit: true,
    canValidate: false,
    draft: null,
    hasRestitution: false,
    restitution: null,
    status: 'VALIDATED',
    validation: DOCUMENT_VALIDATION,
  },
  restituee: {
    canEdit: false,
    canValidate: false,
    draft: null,
    hasRestitution: true,
    restitution: {
      by: STORY_AUTHORS.sg,
      date: { day: 23, month: 9, year: 2026 },
      endTime: { hours: 12, minutes: 0, seconds: 0 },
    },
    status: 'VALIDATED',
    validation: DOCUMENT_VALIDATION,
  },
} satisfies Record<string, Lifecycle>;

const PRESIDENT_DE_SEANCE = { firstName: 'Paul', lastName: 'LEROY' };

const REMOVED_ORDRE_DU_JOUR: DetailedNoticeDeRestitutionMetadataDto['removedOrdresDuJour'][number] = {
  ordreDuJour: {
    id: 'ordreDuJour-2',
    presidentDeSeance: PRESIDENT_DE_SEANCE,
    sessionMeetingDate: { day: 10, month: 3, year: 2026 },
  },
  removedAt: '2026-09-24T10:30:00.000Z',
  removedBy: STORY_AUTHORS.sg,
  takenBy: {
    date: { day: 30, month: 9, year: 2026 },
    id: 'notice-2',
    presidentDeSeance: PRESIDENT_DE_SEANCE,
    time: { hours: 10, minutes: 0, seconds: 0 },
  },
};

// msw handlers are set once while the controls change: they read what the story renders
let storyMetadata: DetailedNoticeDeRestitutionMetadataDto | null = null;

function NoticeDeRestitutionPreviewPageStory(props: {
  lifecycle: keyof typeof LIFECYCLES;
  manuallyEdited: boolean;
  mode: (typeof MODES)[number];
  ordreDuJourRemoved: boolean;
  outdated: boolean;
}) {
  const metadata: DetailedNoticeDeRestitutionMetadataDto = {
    ...LIFECYCLES[props.lifecycle],
    absentMembreIds: [],
    date: { day: 23, month: 9, year: 2026 },
    formation: 'SIEGE',
    hasRenunciation: false,
    id: NOTICE_DE_RESTITUTION_ID,
    isManuallyEdited: props.manuallyEdited,
    justiceDepartmentContactId: null,
    ordresDuJour: [{ comment: '', id: 'ordreDuJour-1' }],
    outdated: props.outdated,
    presidentDeSeanceId: null,
    recordedMembreIds: [],
    removedOrdresDuJour:
      props.ordreDuJourRemoved && props.lifecycle === 'draft' ? [REMOVED_ORDRE_DU_JOUR] : [],
    secretaireDeSeanceId: null,
    time: { hours: 10, minutes: 0, seconds: 0 },
  };
  storyMetadata = metadata;

  // the edit page sends a notice restituée back to its preview
  const isEditing = props.mode === 'edit' && metadata.canEdit;
  const path = isEditing
    ? ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_EDIT
    : ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_PREVIEW;

  return (
    <PageStory
      key={`${props.lifecycle}-${props.ordreDuJourRemoved}-${props.manuallyEdited}-${props.mode}-${props.outdated}`}
      location={generatePath(path, { noticeDeRestitutionId: NOTICE_DE_RESTITUTION_ID })}
      path={path}
      seed={(client) => {
        client.setQueryData(
          noticeDeRestitutionKeys.html({ id: NOTICE_DE_RESTITUTION_ID }),
          noticeDeRestitutionDocument(),
        );
        client.setQueryData(noticeDeRestitutionKeys.metadata({ id: NOTICE_DE_RESTITUTION_ID }), metadata);
      }}
      view="sg"
    >
      {isEditing ? <NoticeDeRestitutionEditPage /> : <NoticeDeRestitutionPreviewPage />}
    </PageStory>
  );
}

const meta = {
  args: {
    lifecycle: 'draft',
    manuallyEdited: false,
    mode: 'preview',
    ordreDuJourRemoved: false,
    outdated: false,
  },
  argTypes: {
    lifecycle: { control: 'inline-radio', options: Object.keys(LIFECYCLES) },
    mode: { control: 'inline-radio', options: MODES },
  },
  // a save or a return to the generated text reads the notice again
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(`*/api/docs/v1/notices-de-restitution/${NOTICE_DE_RESTITUTION_ID}`, () =>
        HttpResponse.json(storyMetadata),
      ),
      http.get(`*/api/docs/v1/notices-de-restitution/${NOTICE_DE_RESTITUTION_ID}.html`, () =>
        HttpResponse.html(noticeDeRestitutionDocument()),
      ),
      http.patch(
        `*/api/docs/v1/notices-de-restitution/${NOTICE_DE_RESTITUTION_ID}/html`,
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.delete(
        `*/api/docs/v1/notices-de-restitution/${NOTICE_DE_RESTITUTION_ID}/document`,
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
  },
  component: NoticeDeRestitutionPreviewPageStory,
  parameters: { layout: 'fullscreen' },
  title: 'Pages/Documents/NoticeDeRestitution',
} satisfies Meta<typeof NoticeDeRestitutionPreviewPageStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
