// PROTOTYPE FON-959, throwaway: three ways to read the year, switched by `view`, for both roles
import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';

import { AppHeader } from '@/layout/header/Header';
import { introspectionHandler, newsHandlers } from '@/shared/storybook/msw.handlers';
import { PageStory } from '@/shared/storybook/PageStory';
import { STORY_USERS } from '@/shared/storybook/story-users';
import { ROUTE_PATHS } from '@/utils/route-path.utils';

import { CalendarPrototype, VIEWS, type View } from './CalendarPrototype';

const ROLES = { member: 'member', secretariat: 'sg' } as const;
type Role = keyof typeof ROLES;

function CalendarPrototypeStory(props: { role: Role; view: View }) {
  const path = props.role === 'member' ? ROUTE_PATHS.TRANSPARENCES.DASHBOARD : ROUTE_PATHS.SG.DASHBOARD;

  return (
    <PageStory key={`${props.role}-${props.view}`} location={path} path={path} view={ROLES[props.role]}>
      <AppHeader />
      <CalendarPrototype role={props.role} view={props.view} />
    </PageStory>
  );
}

const meta = {
  args: { role: 'member', view: 'month' },
  argTypes: {
    role: { control: 'inline-radio', options: Object.keys(ROLES) },
    view: { control: 'inline-radio', options: VIEWS },
  },
  beforeEach: ({ args, msw }) => {
    msw.use(
      http.get('*/api/sessions/v2/new/count', () => HttpResponse.json({ count: 0 })),
      introspectionHandler(STORY_USERS[ROLES[args.role]]),
      ...newsHandlers,
    );
  },
  component: CalendarPrototypeStory,
  parameters: { layout: 'fullscreen' },
  title: 'Pages/Agenda (prototype FON-959)',
} satisfies Meta<typeof CalendarPrototypeStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
