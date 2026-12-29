import type { Meta, StoryObj } from '@storybook/react-vite';

import { RapporteurTag } from './RapporteurTag';

const meta = {
  title: 'Shared/RapporteurTag',
  component: RapporteurTag,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  argTypes: {
    enableTooltip: { control: 'boolean' },
    excludedTitle: { control: 'text' },
    isCurrentUser: { control: 'boolean' },
    rapporteur: { table: { disable: true } },
  },
  args: {
    enableTooltip: true,
    isCurrentUser: false,
    rapporteur: { firstName: 'Honorine', lastName: 'Valrose' },
  },
} satisfies Meta<typeof RapporteurTag>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
