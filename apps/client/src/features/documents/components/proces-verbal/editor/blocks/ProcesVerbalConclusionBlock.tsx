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

type JsonProcesVerbalConclusionBlock = Extract<ProcesVerbalBlock, { kind: 'conclusion' }>;
export const ProcesVerbalConclusionBlock = {
  block: 'conclusion' satisfies ProcesVerbalBlock['kind'],
  name: 'conclusionBlock',

  handles(block: ProcesVerbalBlock): block is JsonProcesVerbalConclusionBlock {
    return block.kind === this.block;
  },

  map(
    procesVerbalId: string,
    block: JsonProcesVerbalConclusionBlock,
    extensions: AnyExtension[],
  ): JSONContent[] {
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

function ConclusionBlockView(props: ReactNodeViewProps) {
  const { edited } = props.node.attrs;
  const active = useBlockActive(props);

  return (
    <NodeViewWrapper
      as="div"
      className={clsx('doc-block doc-block--conclusion', {
        'doc-block--active': active && !edited,
        'doc-block--edited': edited,
      })}
    >
      <NodeViewContent />
      <DocBlockDriftBanner {...props} />
    </NodeViewWrapper>
  );
}

export const ProcesVerbalConclusionBlockNode = Node.create({
  content: 'block*',
  group: 'block',
  isolating: true,
  name: ProcesVerbalConclusionBlock.name,
  selectable: false,

  addAttributes: () => ({
    edited: { default: false, rendered: false },
    generatedHtml: { default: null, rendered: false },
    isPending: { default: false, rendered: false },
    outdated: { default: false },
    procesVerbalId: { default: null, rendered: false },
  }),

  parseHTML() {
    return [{ tag: 'div[data-block-type="conclusion"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-block-type': 'conclusion' }), 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ConclusionBlockView, { selectedOnTextSelection: true });
  },
});
