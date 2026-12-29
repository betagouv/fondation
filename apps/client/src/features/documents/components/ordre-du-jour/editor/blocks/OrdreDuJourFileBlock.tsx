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

type JsonOrdreDuJourFileBlock = Extract<OrdreDuJourBlock, { kind: 'file' }>;
export const OrdreDuJourFileBlock = {
  block: 'file' satisfies OrdreDuJourBlock['kind'],
  handles(block: OrdreDuJourBlock): block is JsonOrdreDuJourFileBlock {
    return block.kind === this.block;
  },

  map(ordreDuJourId: string, block: JsonOrdreDuJourFileBlock, extensions: AnyExtension[]): JSONContent[] {
    return [
      {
        attrs: {
          edited: block.edited,
          editedAt: block.editedAt,
          editedBy: block.editedBy,
          fileId: block.id,
          generatedHtml: block.generatedHtml ?? null,
          isPending: false,
          ordreDuJourId,
          outdated: block.outdated,
          rapporteurs: block.rapporteurs,
        },
        content: toInlineContent(block.html, extensions),
        type: this.name,
      },
    ];
  },

  name: 'ordreDuJourFileBlock',
};

/** The block only stores inline content; parse the `<p>` wrapper away to keep the inline nodes. */
function toInlineContent(html: string, extensions: AnyExtension[]): JSONContent[] {
  const doc = generateJSON(`<p>${html}</p>`, extensions) as JSONContent;
  return doc.content?.flatMap((node) => node.content ?? []) ?? [];
}

function FileBlockView(props: ReactNodeViewProps) {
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
      data-block-type="file"
    >
      {edited && <DocBlockEditedBadge editedAt={editedAt} editedBy={editedBy} place="ordreDuJour" />}

      <NodeViewContent<'p'> as="p" />

      <OrdreDuJourRapporteursChangedNotice {...props} />
    </NodeViewWrapper>
  );
}

export const OrdreDuJourFileBlockNode = Node.create({
  addAttributes: () => ({
    edited: { default: false, rendered: false },
    editedAt: { default: null, rendered: false },
    editedBy: { default: null, rendered: false },
    fileId: { default: null },
    generatedHtml: { default: null, rendered: false },
    isPending: { default: false, rendered: false },
    ordreDuJourId: { default: null, rendered: false },
    outdated: { default: false },
    rapporteurs: { default: [], rendered: false },
  }),
  addNodeView: () => ReactNodeViewRenderer(FileBlockView, { selectedOnTextSelection: true }),
  content: 'inline*',
  group: 'block',
  isolating: true,
  marks: 'bold italic',
  name: OrdreDuJourFileBlock.name,

  parseHTML: () => [{ tag: 'p[data-block-type="file"]' }],

  priority: 200,

  renderHTML: ({ HTMLAttributes }) =>
    // oxfmt-ignore
    ['p', mergeAttributes(HTMLAttributes, { 'data-block-type': 'file' }), 0],

  selectable: false,
});
