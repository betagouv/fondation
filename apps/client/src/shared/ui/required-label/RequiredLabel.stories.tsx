import Input from '@codegouvfr/react-dsfr/Input';
import type { Meta, StoryObj } from '@storybook/react-vite';

import { RequiredLabel } from './RequiredLabel';

const meta = {
  title: 'Shared/RequiredLabel',
  component: RequiredLabel,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  argTypes: {
    children: { control: 'text' },
  },
  args: { children: 'Prénom' },
  render: (args) => <Input label={<RequiredLabel {...args} />} nativeInputProps={{ required: true }} />,
} satisfies Meta<typeof RequiredLabel>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
