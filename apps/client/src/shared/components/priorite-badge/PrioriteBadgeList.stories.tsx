import type { Meta, StoryObj } from '@storybook/react-vite';

import { PrioriteEnum } from '@/shared/enums/priorite.enum';

import { PrioriteBadgeList } from './PrioriteBadge';

const meta = {
  title: 'Shared/PrioriteBadgeList',
  component: PrioriteBadgeList,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  argTypes: {
    acronym: { control: 'boolean' },
    priorites: { control: 'check', options: Object.values(PrioriteEnum) },
    small: { control: 'boolean' },
  },
  args: {
    acronym: false,
    priorites: [PrioriteEnum.PROFILE, PrioriteEnum.ETOILE, PrioriteEnum.OUTRE_MER],
    small: true,
  },
} satisfies Meta<typeof PrioriteBadgeList>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
