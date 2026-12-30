import type { Meta, StoryObj } from '@storybook/react-vite';

import { PrioriteEnum } from '@/shared/enums/priorite.enum';

import { PrioriteBadge } from './PrioriteBadge';

const priorites = Object.values(PrioriteEnum);

const meta = {
  title: 'Shared/PrioriteBadge',
  component: PrioriteBadge,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  argTypes: {
    acronym: { control: 'boolean' },
    priorite: { control: 'inline-radio', options: priorites },
    small: { control: 'boolean' },
  },
  args: {
    acronym: false,
    priorite: PrioriteEnum.ETOILE,
    small: true,
  },
} satisfies Meta<typeof PrioriteBadge>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
