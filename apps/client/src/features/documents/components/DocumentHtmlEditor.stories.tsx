import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import { noticeDeRestitutionDocument } from './document.fixture';
import { DocumentHtmlEditor } from './DocumentHtmlEditor';

const meta = {
  title: 'Features/DocumentEditor/NoticeDeRestitution',
  component: DocumentHtmlEditor,
  parameters: { controls: { include: ['html', 'previewDisabledReason', 'title'] }, layout: 'padded' },
  args: {
    html: noticeDeRestitutionDocument(),
    onHtmlChange: fn().mockName('onHtmlChange'),
    onPreview: fn().mockName('onPreview'),
    title: 'Notice de restitution',
  },
  // the editor reads its html once: the key starts it again when the control changes it
  render: (args) => <DocumentHtmlEditor key={args.html} {...args} />,
} satisfies Meta<typeof DocumentHtmlEditor>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
