import type { Meta, StoryObj } from '@storybook/react-vite';

import { FormationEnum } from '@/shared/enums/formation.enum';
import { IssuePropositionEnum } from '@/shared/enums/issue-proposition.enum';

import { IssuePropositionBadge } from './IssuePropositionBadge';

const formations = Object.values(FormationEnum);
const issues = Object.values(IssuePropositionEnum);

const meta = {
  title: 'Shared/IssuePropositionBadge',
  component: IssuePropositionBadge,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  argTypes: {
    acronym: { control: 'boolean' },
    formation: { control: 'inline-radio', options: formations },
    issue: { control: 'inline-radio', options: issues },
    label: { table: { disable: true } },
    small: { control: 'boolean' },
  },
  args: {
    acronym: false,
    formation: FormationEnum.SIEGE,
    issue: IssuePropositionEnum.AVIS_CONFORME_OU_FAVORABLE,
    small: true,
  },
} satisfies Meta<typeof IssuePropositionBadge>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
