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
        attrs: { edited: block.edited, issue: block.issue },
        content: generateJSON(block.html, extensions).content ?? [],
        type: this.name,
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
  content: 'block*',
  group: 'block',
  isolating: true,
  marks: 'bold italic',
  name: ProcesVerbalSectionIntroBlock.name,
  selectable: true,

  addAttributes: () => ({
    edited: { default: false, rendered: false },
    issue: { default: null },
  }),
  parseHTML: () => [{ tag: 'div[data-block-type="section-intro"]' }],
  renderHTML: ({ HTMLAttributes }) =>
    // oxfmt-ignore
    ['div', mergeAttributes(HTMLAttributes, { 'data-block-type': 'section-intro'}), 0],

  addNodeView: () => ReactNodeViewRenderer(SectionIntroBlockView, { selectedOnTextSelection: true }),
});
