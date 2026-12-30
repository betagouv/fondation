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

import { DocBlockEditedBadge } from '@/features/documents/components/blocks/DocBlockEditedBadge';
import { useBlockActive } from '@/features/documents/components/blocks/useBlockActive';

import { type OrdreDuJourBlock } from './ordre-du-jour-blocks.type';
import { OrdreDuJourRapporteursChangedNotice } from './OrdreDuJourRapporteursChangedNotice';

type JsonOrdreDuJourPropositionBlock = Extract<OrdreDuJourBlock, { kind: 'proposition' }>;
export const OrdreDuJourPropositionBlock = {
  block: 'proposition' satisfies OrdreDuJourBlock['kind'],
  handles(block: OrdreDuJourBlock): block is JsonOrdreDuJourPropositionBlock {
    return block.kind === this.block;
  },

  map(
    ordreDuJourId: string,
    block: JsonOrdreDuJourPropositionBlock,
    extensions: AnyExtension[],
  ): JSONContent[] {
    return [
      {
        attrs: {
          edited: block.edited,
          editedAt: block.editedAt,
          editedBy: block.editedBy,
          generatedHtml: block.generatedHtml ?? null,
          isPending: false,
          ordreDuJourId,
          ordreDuJourPropositionId: block.id,
          outdated: block.outdated,
          rapporteurs: block.rapporteurs,
        },
        content: toInlineContent(block.html, extensions),
        type: this.name,
      },
    ];
  },

  name: 'ordreDuJourPropositionBlock',
};

/** The block only stores inline content; parse the `<p>` wrapper away to keep the inline nodes. */
function toInlineContent(html: string, extensions: AnyExtension[]): JSONContent[] {
  const doc = generateJSON(`<p>${html}</p>`, extensions) as JSONContent;
  return doc.content?.flatMap((node) => node.content ?? []) ?? [];
}

function PropositionBlockView(props: ReactNodeViewProps) {
  const { edited, editedAt, editedBy, outdated } = props.node.attrs;
  const active = useBlockActive(props);

  return (
    <NodeViewWrapper
      as="div"
      className={clsx('doc-block', {
        'doc-block--active': active && !edited,
        'doc-block--edited': edited,
        'doc-block--warning': outdated,
      })}
      data-block-type="proposition"
    >
      {edited && <DocBlockEditedBadge editedAt={editedAt} editedBy={editedBy} place="ordreDuJour" />}

      <NodeViewContent<'p'> as="p" />

      <OrdreDuJourRapporteursChangedNotice {...props} />
    </NodeViewWrapper>
  );
}

export const OrdreDuJourPropositionBlockNode = Node.create({
  addAttributes: () => ({
    edited: { default: false, rendered: false },
    editedAt: { default: null, rendered: false },
    editedBy: { default: null, rendered: false },
    generatedHtml: { default: null, rendered: false },
    isPending: { default: false, rendered: false },
    ordreDuJourId: { default: null, rendered: false },
    ordreDuJourPropositionId: { default: null },
    outdated: { default: false },
    rapporteurs: { default: [], rendered: false },
  }),
  addNodeView: () => ReactNodeViewRenderer(PropositionBlockView, { selectedOnTextSelection: true }),
  content: 'inline*',
  group: 'block',
  isolating: true,
  marks: 'bold italic',
  name: OrdreDuJourPropositionBlock.name,

  parseHTML: () => [{ tag: 'p[data-block-type="proposition"]' }],

  priority: 200,

  renderHTML: ({ HTMLAttributes }) =>
    // oxfmt-ignore
    ['p', mergeAttributes(HTMLAttributes, { 'data-block-type': 'proposition' }), 0],

  selectable: false,
});
