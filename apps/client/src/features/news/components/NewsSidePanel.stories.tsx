import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { useEffect } from 'react';

import { NewsPanelProvider, useNewsPanel } from '../context/news-panel.context';
import { introspectionHandler, newsHandlers } from '@/shared/storybook/msw.handlers';
import { STORY_USERS } from '@/shared/storybook/story-users';
import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import type { ListedNewsEditionsDto } from '@api/types';
import { authKeys } from '@queries/auth.queries';

import { NewsHeaderButton } from './NewsHeaderButton';
import { NewsSidePanel } from './NewsSidePanel';

const EDITIONS = ['SEVERAL', 'NONE', 'FAILED'] as const;

/** an answer other than several replaces the one of newsHandlers: undefined lets it answer */
function answerOf(editions: (typeof EDITIONS)[number]) {
  if (editions === 'NONE')
    return HttpResponse.json<ListedNewsEditionsDto>({ currentPageIndex: 1, items: [], totalCount: 0 });
  if (editions === 'FAILED') return new HttpResponse(null, { status: 500 });
  return undefined;
}

function OpenNewsPanel() {
  const { open } = useNewsPanel();
  useEffect(open, [open]);
  return null;
}

function NewsSidePanelStory(props: { editions: (typeof EDITIONS)[number] }) {
  return (
    <StoryQueryClient
      key={props.editions}
      seed={(client) => client.setQueryData(authKeys.introspectSession(), STORY_USERS.member)}
    >
      <NewsPanelProvider>
        <div className="fr-p-4v">
          <NewsHeaderButton />
        </div>
        <OpenNewsPanel />
        <NewsSidePanel />
      </NewsPanelProvider>
    </StoryQueryClient>
  );
}

const meta = {
  argTypes: {
    editions: { control: 'inline-radio', options: EDITIONS },
  },
  args: { editions: 'SEVERAL' },
  beforeEach: ({ args, msw }) => {
    msw.use(
      http.get('*/api/news/v1', () => answerOf(args.editions)),
      introspectionHandler(STORY_USERS.member),
      ...newsHandlers,
    );
  },
  component: NewsSidePanelStory,
  parameters: {
    docs: {
      description: {
        component:
          'Le panneau ouvert par le bouton "Nouveautés" du header. Il liste les éditions de la plus récente à la plus ancienne, chacune avec ses nouveautés rangées par catégorie. Une nouveauté peut mener à son écran ("Voir") et au centre d\'aide : ces liens ouvrent l\'écran dans le même onglet et ferment le panneau. Sans édition publiée, le panneau le dit. Un échec de chargement propose de réessayer.',
      },
    },
    layout: 'fullscreen',
  },
  title: 'Features/News/NewsSidePanel',
} satisfies Meta<typeof NewsSidePanelStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
