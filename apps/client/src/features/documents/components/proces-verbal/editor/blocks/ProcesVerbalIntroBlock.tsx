import {
  generateJSON,
  mergeAttributes,
  Node,
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type AnyExtension,
  type JSONContent,
  type ReactNodeViewProps,
} from '@tiptap/react';
import clsx from 'clsx';

import { DocBlockDriftBanner } from '@/features/documents/components/blocks/DocBlockDriftBanner';
import { useBlockActive } from '@/features/documents/components/blocks/useBlockActive';

import { type ProcesVerbalBlock } from './proces-verbal-blocks.type';

type JsonProcesVerbalIntroBlock = Extract<ProcesVerbalBlock, { kind: 'intro' }>;
export const ProcesVerbalIntroBlock = {
  block: 'intro' satisfies ProcesVerbalBlock['kind'],
  name: 'introBlock',

  handles(block: ProcesVerbalBlock): block is JsonProcesVerbalIntroBlock {
    return block.kind === this.block;
  },

  map(procesVerbalId: string, block: JsonProcesVerbalIntroBlock, extensions: AnyExtension[]): JSONContent[] {
    return [
      {
        attrs: {
          edited: block.edited,
          generatedHtml: block.generatedHtml,
          isPending: false,
          outdated: block.outdated,
          procesVerbalId,
        },
        content: generateJSON(block.html, extensions).content ?? [],
        type: this.name,
      },
    ];
  },
};

function IntroBlockView(props: ReactNodeViewProps) {
  const { edited, outdated } = props.node.attrs;
  const active = useBlockActive(props);

  return (
    <NodeViewWrapper
      as="div"
      className={clsx('doc-block', {
        'doc-block--active': active && !edited,
        'doc-block--edited': edited,
        'doc-block--warning': outdated,
      })}
    >
      <NodeViewContent />

      <DocBlockDriftBanner {...props} />
    </NodeViewWrapper>
  );
}

export const ProcesVerbalIntroBlockNode = Node.create({
  content: 'block*',
  group: 'block',
  isolating: true,
  name: ProcesVerbalIntroBlock.name,
  selectable: false,

  addAttributes: () => ({
    edited: { default: false, rendered: false },
    generatedHtml: { default: null, rendered: false },
    isPending: { default: false, rendered: false },
    outdated: { default: false },
    procesVerbalId: { default: null, rendered: false },
  }),

  parseHTML: () => [{ tag: 'div[data-block-type="intro"]' }],

  renderHTML: ({ HTMLAttributes }) =>
    // oxfmt-ignore
    ['div', mergeAttributes(HTMLAttributes, { 'data-block-type': 'intro' }), 0],

  addNodeView: () => ReactNodeViewRenderer(IntroBlockView, { selectedOnTextSelection: true }),
});
