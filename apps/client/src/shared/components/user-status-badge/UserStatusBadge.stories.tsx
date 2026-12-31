import type { Meta, StoryObj } from '@storybook/react-vite';

import { UserStatusBadge } from './UserStatusBadge';

const meta = {
  title: 'Shared/UserStatusBadge',
  component: UserStatusBadge,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  argTypes: { status: { control: 'inline-radio', options: ['ACTIVE', 'DEACTIVATED'] } },
  args: { status: 'ACTIVE' },
} satisfies Meta<typeof UserStatusBadge>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
