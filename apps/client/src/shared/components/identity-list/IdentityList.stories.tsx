import type { Meta, StoryObj } from '@storybook/react-vite';

import { FormattedPosteDuration } from '@/i18n/components';

import { IdentityList } from './IdentityList';

function IdentityListStory(props: {
  currentPoste: string;
  grade: string;
  hasBirthDate: boolean;
  hasPosteDuration: boolean;
  rank: string;
  targetedGrade: string;
  targetedPoste: string;
}) {
  return (
    <IdentityList
      birthDate={props.hasBirthDate ? { day: 22, month: 6, year: 1962 } : null}
      currentPoste={props.currentPoste || null}
      grade={props.grade || null}
      posteDuration={
        props.hasPosteDuration && <FormattedPosteDuration value={{ day: 1, month: 9, year: 2022 }} />
      }
      rank={props.rank || null}
      targetedGrade={props.targetedGrade || null}
      targetedPoste={props.targetedPoste || null}
    />
  );
}

const meta = {
  title: 'Shared/IdentityList',
  component: IdentityListStory,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    currentPoste: 'Avocat général CC PARIS',
    grade: 'G3sup',
    hasBirthDate: true,
    hasPosteDuration: true,
    rank: '(2 sur une liste de 6)',
    targetedGrade: 'G3sup',
    targetedPoste: 'Premier avocat général CC PARIS',
  },
} satisfies Meta<typeof IdentityListStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
