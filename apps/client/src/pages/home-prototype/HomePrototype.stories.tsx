// PROTOTYPE FON-959, throwaway: the home page of each role once the calendar exists
import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';

import { AppHeader } from '@/layout/header/Header';
import { introspectionHandler, newsHandlers } from '@/shared/storybook/msw.handlers';
import { PageStory } from '@/shared/storybook/PageStory';
import { STORY_USERS } from '@/shared/storybook/story-users';
import { ROUTE_PATHS } from '@/utils/route-path.utils';

import { MemberHomePrototype, SecretariatHomePrototype } from './HomePrototype';

const ROLES = { member: 'member', secretariat: 'sg' } as const;
type Role = keyof typeof ROLES;

function HomePrototypeStory(props: { role: Role }) {
  const path = props.role === 'member' ? ROUTE_PATHS.TRANSPARENCES.DASHBOARD : ROUTE_PATHS.SG.DASHBOARD;

  return (
    <PageStory key={props.role} location={path} path={path} view={ROLES[props.role]}>
      <AppHeader />
      {props.role === 'member' ? <MemberHomePrototype /> : <SecretariatHomePrototype />}
    </PageStory>
  );
}

const meta = {
  args: { role: 'member' },
  argTypes: { role: { control: 'inline-radio', options: Object.keys(ROLES) } },
  beforeEach: ({ args, msw }) => {
    msw.use(
      http.get('*/api/sessions/v2/new/count', () => HttpResponse.json({ count: 1 })),
      introspectionHandler(STORY_USERS[ROLES[args.role]]),
      ...newsHandlers,
    );
  },
  component: HomePrototypeStory,
  parameters: { layout: 'fullscreen' },
  title: 'Pages/Accueil (prototype FON-959)',
} satisfies Meta<typeof HomePrototypeStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
