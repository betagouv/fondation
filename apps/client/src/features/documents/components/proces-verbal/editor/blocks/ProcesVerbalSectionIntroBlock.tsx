import { generateJSON, mergeAttributes, type AnyExtension, type JSONContent } from '@tiptap/core';
import {
  Node,
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type ReactNodeViewProps,
} from '@tiptap/react';
import clsx from 'clsx';

import { useBlockActive } from '@/features/documents/components/blocks/useBlockActive';

import { type ProcesVerbalBlock } from './proces-verbal-blocks.type';

type JsonProcesVerbalSectionIntroBlock = Extract<ProcesVerbalBlock, { kind: 'section-intro' }>;
export const ProcesVerbalSectionIntroBlock = {
  block: 'section-intro' satisfies ProcesVerbalBlock['kind'],
  name: 'sectionIntroBlock',

  handles(block: ProcesVerbalBlock): block is JsonProcesVerbalSectionIntroBlock {
    return block.kind === this.block;
  },

  map(block: JsonProcesVerbalSectionIntroBlock, extensions: AnyExtension[]): JSONContent[] {
    return [
      {
        type: this.name,
        attrs: { outcome: block.outcome, edited: block.edited },
        content: generateJSON(block.html, extensions).content ?? [],
      },
    ];
  },
};

function SectionIntroBlockView(props: ReactNodeViewProps) {
  const active = useBlockActive(props);
  return (
    <NodeViewWrapper
      as="div"
      className={clsx('doc-block', {
        'doc-block--active': active && !props.node.attrs.edited,
        'doc-block--edited': props.node.attrs.edited,
      })}
    >
      <NodeViewContent />
    </NodeViewWrapper>
  );
}

export const ProcesVerbalSectionIntroBlockNode = Node.create({
  name: ProcesVerbalSectionIntroBlock.name,
  group: 'block',
  content: 'block*',
  marks: 'bold italic',
  isolating: true,
  selectable: true,

  addAttributes: () => ({
    outcome: { default: null },
    edited: { default: false, rendered: false },
  }),
  parseHTML: () => [{ tag: 'div[data-block-type="section-intro"]' }],
  renderHTML: ({ HTMLAttributes }) =>
    // oxfmt-ignore
    ['div', mergeAttributes(HTMLAttributes, { 'data-block-type': 'section-intro'}), 0],

  addNodeView: () => ReactNodeViewRenderer(SectionIntroBlockView, { selectedOnTextSelection: true }),
});
