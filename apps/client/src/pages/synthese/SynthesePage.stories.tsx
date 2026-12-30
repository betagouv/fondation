import type { Meta, StoryObj } from '@storybook/react-vite';
import { generatePath } from 'react-router';

import { PageStory } from '@/shared/storybook/PageStory';
import { seedStorySession, STORY_SESSION_ID } from '@/shared/storybook/story-session';
import { STORY_USERS, STORY_VIEWS, type StoryView } from '@/shared/storybook/story-users';
import {
  makeSynthese,
  SYNTHESE_ATTACHMENTS,
  SYNTHESE_PROPOSITION_ID,
  syntheseObservationsHandlers,
} from '@/shared/storybook/synthese.fixtures';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { syntheseKeys } from '@queries/synthese.queries';

import { SynthesePage } from './SynthesePage';

const SYNTHESE = makeSynthese({
  auditionDate: { day: 15, month: 10, year: 2026 },
  auditionTime: { hours: 14, minutes: 30, seconds: 0 },
  observantsAnnonces: ['BERNARD Paul', 'MARTIN Léa'],
  priorities: ['ETOILE'],
  synthese: {
    attachments: SYNTHESE_ATTACHMENTS,
    readers: [{ firstName: 'Jean', id: STORY_USERS.membre.id, lastName: 'Petit' }],
  },
});

function SynthesePageStory(props: { view: StoryView }) {
  return (
    <PageStory
      location={generatePath(ROUTE_PATHS.SYNTHESE, {
        propositionId: SYNTHESE_PROPOSITION_ID,
        sessionId: STORY_SESSION_ID,
      })}
      path={ROUTE_PATHS.SYNTHESE}
      seed={(client) => {
        seedStorySession(client);
        client.setQueryData(
          syntheseKeys.detailsSynthese({
            propositionId: SYNTHESE_PROPOSITION_ID,
            sessionId: STORY_SESSION_ID,
          }),
          { ...SYNTHESE, synthese: { ...SYNTHESE.synthese, canWrite: props.view === 'sg' } },
        );
      }}
      view={props.view}
    >
      <SynthesePage />
    </PageStory>
  );
}

const meta = {
  args: { view: 'sg' },
  argTypes: { view: { control: 'inline-radio', options: STORY_VIEWS } },
  beforeEach: ({ msw }) => {
    msw.use(...syntheseObservationsHandlers);
  },
  component: SynthesePageStory,
  parameters: { layout: 'fullscreen' },
  title: 'Pages/Details/Synthese',
} satisfies Meta<typeof SynthesePageStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
