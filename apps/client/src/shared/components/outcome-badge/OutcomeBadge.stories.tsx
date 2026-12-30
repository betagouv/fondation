import type { Meta, StoryObj } from '@storybook/react-vite';

import { FormationEnum } from '@/shared/enums/formation.enum';
import { PropositionOutcomeEnum } from '@/shared/enums/proposition-outcome.enum';

import { OutcomeBadge } from './OutcomeBadge';

const formations = Object.values(FormationEnum);
const outcomes = Object.values(PropositionOutcomeEnum);

const meta = {
  title: 'Shared/OutcomeBadge',
  component: OutcomeBadge,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  argTypes: {
    acronym: { control: 'boolean' },
    formation: { control: 'inline-radio', options: formations },
    label: { table: { disable: true } },
    outcome: { control: 'inline-radio', options: outcomes },
    small: { control: 'boolean' },
  },
  args: {
    acronym: false,
    formation: FormationEnum.SIEGE,
    outcome: PropositionOutcomeEnum.VALIDATED,
    small: true,
  },
} satisfies Meta<typeof OutcomeBadge>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
