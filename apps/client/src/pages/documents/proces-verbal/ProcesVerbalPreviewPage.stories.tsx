import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { generatePath } from 'react-router';

import { procesVerbalBlocks } from '@/features/documents/components/document-blocks.fixtures';
import { procesVerbalDocument } from '@/features/documents/components/document.fixture';
import {
  DOCUMENT_LIFECYCLES,
  type DocumentLifecycleName,
} from '@/shared/storybook/document-lifecycles.fixtures';
import { PageStory } from '@/shared/storybook/PageStory';
import { seedStorySession, STORY_SESSION_ID } from '@/shared/storybook/story-session';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { DetailedProcesVerbalDocumentDto, DetailedProcesVerbalMetadataDto } from '@api/types';
import { procesVerbalKeys } from '@queries/ordre-du-jour.queries';

import { ProcesVerbalEditPage } from './ProcesVerbalEditPage';
import { ProcesVerbalPreviewPage } from './ProcesVerbalPreviewPage';

const PROCES_VERBAL_ID = 'proces-verbal-1';
const MODES = ['preview', 'edit'] as const;

// msw handlers are set once while the controls change: they read what the story renders
let storyBlocks: DetailedProcesVerbalDocumentDto = { blocks: [] };
let storyMetadata: DetailedProcesVerbalMetadataDto | null = null;

function ProcesVerbalPreviewPageStory(props: {
  changedSinceValidation: boolean;
  lifecycle: DocumentLifecycleName;
  mode: (typeof MODES)[number];
  outdated: boolean;
}) {
  const lifecycle = DOCUMENT_LIFECYCLES[props.lifecycle];
  const blocks = procesVerbalBlocks({ outdated: props.outdated, rewritten: true });
  const metadata: DetailedProcesVerbalMetadataDto = {
    ...lifecycle,
    absentMembres: [],
    // the API only tells what the validated version did not follow
    changedSinceValidation:
      props.changedSinceValidation && lifecycle.hasValidatedVersion ? ['OUTCOME', 'RAPPORTEURS'] : [],
    hasRenunciation: false,
    id: PROCES_VERBAL_ID,
    isManuallyEdited: blocks.some((block) => block.edited),
    justiceDepartmentContactId: null,
    ordreDuJourId: 'ordreDuJour-1',
    outdated: props.outdated,
    outdatedPropositions: blocks.filter((block) => block.kind === 'file' && block.outdated).length,
    presidentDeSeanceId: null,
    recordedMembres: [],
    secretaireDeSeanceId: null,
    session: { id: STORY_SESSION_ID },
    sessionMeetingDate: { day: 3, month: 3, year: 2026 },
    sessionMeetingEndingTime: { hours: 12, minutes: 0, seconds: 0 },
    sessionMeetingStartingTime: { hours: 9, minutes: 30, seconds: 0 },
  };
  storyBlocks = { blocks };
  storyMetadata = metadata;

  const path =
    props.mode === 'edit' ? ROUTE_PATHS.SG.GDS.PROCES_VERBAL_EDIT : ROUTE_PATHS.SG.GDS.PROCES_VERBAL_PREVIEW;

  return (
    <PageStory
      key={`${props.lifecycle}-${props.changedSinceValidation}-${props.mode}-${props.outdated}`}
      location={generatePath(path, { procesVerbalId: PROCES_VERBAL_ID, sessionId: STORY_SESSION_ID })}
      path={path}
      seed={(client) => {
        seedStorySession(client);
        client.setQueryData(procesVerbalKeys.html(PROCES_VERBAL_ID), procesVerbalDocument());
        client.setQueryData(procesVerbalKeys.details(PROCES_VERBAL_ID), metadata);
      }}
      view="sg"
    >
      {props.mode === 'edit' ? <ProcesVerbalEditPage /> : <ProcesVerbalPreviewPage />}
    </PageStory>
  );
}

const meta = {
  args: { changedSinceValidation: false, lifecycle: 'neverValidated', mode: 'preview', outdated: false },
  argTypes: {
    lifecycle: { control: 'inline-radio', options: Object.keys(DOCUMENT_LIFECYCLES) },
    mode: { control: 'inline-radio', options: MODES },
  },
  // the edit page waits for blocks fetched after it mounts: they cannot come from the seeded cache
  beforeEach: ({ msw }) => {
    msw.use(
      http.get('*/api/docs/v1/proces-verbaux/:procesVerbalId', () => HttpResponse.json(storyMetadata)),
      http.get('*/api/docs/v1/proces-verbaux/:procesVerbalId/blocks', () => HttpResponse.json(storyBlocks)),
      http.patch(
        '*/api/docs/v1/proces-verbaux/:procesVerbalId/blocks/*',
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.delete(
        '*/api/docs/v1/proces-verbaux/:procesVerbalId/blocks/*',
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
  },
  component: ProcesVerbalPreviewPageStory,
  parameters: { layout: 'fullscreen' },
  title: 'Pages/Documents/ProcesVerbal',
} satisfies Meta<typeof ProcesVerbalPreviewPageStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
