import type { Meta, StoryObj } from '@storybook/react-vite';

import { RAPPORT_STATUSES } from '@/shared/enums/rapport-status.enum';

import { RapportStateTag } from './RapportStateTag';

const meta = {
  title: 'Shared/RapportStateTag',
  component: RapportStateTag,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  argTypes: {
    state: { control: 'inline-radio', options: RAPPORT_STATUSES },
  },
  args: { state: 'IN_PROGRESS' },
} satisfies Meta<typeof RapportStateTag>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
