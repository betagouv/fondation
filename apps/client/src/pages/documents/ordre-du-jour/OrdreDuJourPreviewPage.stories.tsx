import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { generatePath } from 'react-router';

import { ordreDuJourBlocks } from '@/features/documents/components/document-blocks.fixtures';
import { ordreDuJourDocument } from '@/features/documents/components/document.fixture';
import {
  DOCUMENT_LIFECYCLES,
  type DocumentLifecycleName,
} from '@/shared/storybook/document-lifecycles.fixtures';
import { PageStory } from '@/shared/storybook/PageStory';
import { seedStorySession, STORY_SESSION_ID } from '@/shared/storybook/story-session';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { DetailedOrdreDuJourDocumentBlocksDto, DetailedOrdreDuJourMetadata } from '@api/types';
import { ordreDuJourKeys } from '@queries/ordre-du-jour.queries';

import { OrdreDuJourEditPage } from './OrdreDuJourEditPage';
import { OrdreDuJourPreviewPage } from './OrdreDuJourPreviewPage';

const ORDRE_DU_JOUR_ID = 'ordreDuJour-1';
const MODES = ['preview', 'edit'] as const;

// msw handlers are set once while the controls change: they read what the story renders
let storyBlocks: DetailedOrdreDuJourDocumentBlocksDto = { blocks: [] };
let storyMetadata: DetailedOrdreDuJourMetadata | null = null;

function OrdreDuJourPreviewPageStory(props: {
  lifecycle: DocumentLifecycleName;
  mode: (typeof MODES)[number];
  outdated: boolean;
}) {
  const blocks = ordreDuJourBlocks({ outdated: props.outdated, rewritten: true });
  const metadata: DetailedOrdreDuJourMetadata = {
    ...DOCUMENT_LIFECYCLES[props.lifecycle],
    date: { day: 3, month: 3, year: 2026 },
    id: ORDRE_DU_JOUR_ID,
    isManuallyEdited: blocks.some((block) => block.edited),
    outdated: props.outdated,
    outdatedPropositions: blocks.filter((block) => block.outdated).length,
    presidentDeSeanceId: null,
    session: { id: STORY_SESSION_ID },
    sessionMeetingDate: { day: 3, month: 3, year: 2026 },
  };
  storyBlocks = { blocks };
  storyMetadata = metadata;

  const path =
    props.mode === 'edit' ? ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_EDIT : ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_PREVIEW;

  return (
    <PageStory
      key={`${props.lifecycle}-${props.mode}-${props.outdated}`}
      location={generatePath(path, { ordreDuJourId: ORDRE_DU_JOUR_ID, sessionId: STORY_SESSION_ID })}
      path={path}
      seed={(client) => {
        seedStorySession(client);
        client.setQueryData(ordreDuJourKeys.ordreDuJourHtml(ORDRE_DU_JOUR_ID), ordreDuJourDocument());
        client.setQueryData(
          ordreDuJourKeys.detailsOrdreDuJourMetadata({ ordreDuJourId: ORDRE_DU_JOUR_ID }),
          metadata,
        );
      }}
      view="sg"
    >
      {props.mode === 'edit' ? <OrdreDuJourEditPage /> : <OrdreDuJourPreviewPage />}
    </PageStory>
  );
}

const meta = {
  argTypes: {
    lifecycle: { control: 'inline-radio', options: Object.keys(DOCUMENT_LIFECYCLES) },
    mode: { control: 'inline-radio', options: MODES },
  },
  args: { lifecycle: 'neverValidated', mode: 'preview', outdated: false },
  // the edit page waits for blocks fetched after it mounts: they cannot come from the seeded cache
  beforeEach: ({ msw }) => {
    msw.use(
      http.get('*/api/docs/v1/ordres-du-jour/:ordreDuJourId', () => HttpResponse.json(storyMetadata)),
      http.get('*/api/docs/v1/ordres-du-jour/:ordreDuJourId/blocks', () => HttpResponse.json(storyBlocks)),
      http.patch(
        '*/api/docs/v1/ordres-du-jour/:ordreDuJourId/blocks/propositions/:propositionId',
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.delete(
        '*/api/docs/v1/ordres-du-jour/:ordreDuJourId/blocks/propositions/:propositionId',
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.put(
        '*/api/docs/v1/ordres-du-jour/:ordreDuJourId/propositions',
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
  },
  component: OrdreDuJourPreviewPageStory,
  parameters: { layout: 'fullscreen' },
  title: 'Pages/Documents/OrdreDuJour',
} satisfies Meta<typeof OrdreDuJourPreviewPageStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
