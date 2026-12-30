import Button from '@codegouvfr/react-dsfr/Button';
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
import { FormattedMessage } from 'react-intl';
import { generatePath, useLocation, useParams } from 'react-router';

import { DocBlockDriftBanner } from '@/features/documents/components/blocks/DocBlockDriftBanner';
import { DocBlockEditedBadge } from '@/features/documents/components/blocks/DocBlockEditedBadge';
import { ROUTE_PATHS } from '@/utils/route-path.utils';

import { type ProcesVerbalBlock } from './proces-verbal-blocks.type';
import { ProcesVerbalPropositionNote } from './ProcesVerbalPropositionNote';

type JsonProcesVerbalPropositionBlock = Extract<ProcesVerbalBlock, { kind: 'proposition' }>;
export const ProcesVerbalPropositionBlock = {
  block: 'proposition' satisfies ProcesVerbalBlock['kind'],
  name: 'propositionBlock',

  handles(block: ProcesVerbalBlock): block is JsonProcesVerbalPropositionBlock {
    return block.kind === this.block;
  },

  map(
    procesVerbalId: string,
    block: JsonProcesVerbalPropositionBlock,
    extensions: AnyExtension[],
  ): JSONContent[] {
    return [
      {
        type: this.name,
        attrs: {
          edited: block.edited,
          editedAt: block.editedAt,
          editedBy: block.editedBy,
          fromOrdreDuJour: block.fromOrdreDuJour,
          generatedHtml: block.generatedHtml,
          isPending: false,
          name: block.name,
          note: block.note,
          ordreDuJourEditedAt: block.ordreDuJourEditedAt,
          ordreDuJourEditedBy: block.ordreDuJourEditedBy,
          ordreDuJourHtml: block.ordreDuJourHtml,
          ordreDuJourId: block.ordreDuJourId,
          outdated: block.outdated,
          procesVerbalId,
          propositionId: block.propositionId,
        },
        content: generateJSON(block.html, extensions).content,
      },
    ];
  },
};

function PropositionBlockView(props: ReactNodeViewProps) {
  const {
    ordreDuJourEditedAt,
    ordreDuJourEditedBy,
    ordreDuJourId,
    propositionId,
    edited,
    editedAt,
    editedBy,
    fromOrdreDuJour,
    name,
    note,
    procesVerbalId,
    outdated,
  } = props.node.attrs;
  const { sessionId } = useParams<{ sessionId: string }>();
  const { pathname } = useLocation();

  return (
    <NodeViewWrapper
      className={clsx('doc-block doc-block--proposition', {
        'doc-block--warning': (outdated || note?.outdatedBy) && propositionId,
      })}
      data-block-type="proposition"
    >
      <div className={clsx('doc-block__read-only', { 'doc-block--edited': edited })} contentEditable={false}>
        {edited && (
          <DocBlockEditedBadge
            editedAt={editedAt}
            editedBy={editedBy}
            fromOrdreDuJour={fromOrdreDuJour}
            ordreDuJourEditedAt={ordreDuJourEditedAt}
            ordreDuJourEditedBy={ordreDuJourEditedBy}
            place="procesVerbal"
          />
        )}

        <NodeViewContent contentEditable={false} />
      </div>

      {/* the correction belongs to the proposition, not to the note under it */}
      {ordreDuJourId && sessionId && (
        <div className="flex justify-end" contentEditable={false}>
          <Button
            iconId="fr-icon-edit-line"
            iconPosition="right"
            linkProps={{
              state: { procesVerbalPath: pathname },
              to: generatePath(ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_EDIT, { ordreDuJourId, sessionId }),
            }}
            priority="tertiary no outline"
            size="small"
          >
            <FormattedMessage defaultMessage="Corriger le bloc dans l'ODJ" />
          </Button>
        </div>
      )}

      {propositionId && procesVerbalId && sessionId && (
        <ProcesVerbalPropositionNote
          name={name}
          note={note}
          onDraftChange={(html) => props.editor.commands.draftPropositionNote(propositionId, html)}
          onStored={(stored) => {
            const pos = props.getPos();
            if (pos == null) return;

            // the note is already stored: undoing the procès-verbal's text must not bring an older one back
            props.editor.view.dispatch(
              props.editor.state.tr.setNodeAttribute(pos, 'note', stored).setMeta('addToHistory', false),
            );
          }}
          procesVerbalId={procesVerbalId}
          propositionId={propositionId}
          sessionId={sessionId}
        />
      )}

      <DocBlockDriftBanner {...props} acknowledgeable={false} />
    </NodeViewWrapper>
  );
}

export const ProcesVerbalPropositionBlockNode = Node.create({
  name: ProcesVerbalPropositionBlock.name,
  content: 'block*',
  marks: 'bold italic',
  isolating: true,
  selectable: false,
  draggable: false,
  addAttributes: () => ({
    edited: { default: false, rendered: false },
    editedAt: { default: null, rendered: false },
    editedBy: { default: null, rendered: false },
    fromOrdreDuJour: { default: false, rendered: false },
    generatedHtml: { default: null, rendered: false },
    isPending: { default: false, rendered: false },
    name: { default: '', rendered: false },
    note: { default: null, rendered: false },
    ordreDuJourEditedAt: { default: null, rendered: false },
    ordreDuJourEditedBy: { default: null, rendered: false },
    ordreDuJourHtml: { default: null, rendered: false },
    ordreDuJourId: { default: null, rendered: false },
    outdated: { default: false },
    procesVerbalId: { default: null, rendered: false },
    propositionId: { default: null },
  }),
  parseHTML: () => [{ tag: 'fon-block-proposition' }],
  renderHTML: ({ HTMLAttributes }) =>
    // oxfmt-ignore
    ['fon-block-proposition', mergeAttributes(HTMLAttributes), 0],

  addNodeView: () => ReactNodeViewRenderer(PropositionBlockView, { selectedOnTextSelection: true, as: 'li' }),
});

/** Ordered container for the proposition blocks — a valid `propositionBlock+` parent so undo/redo stay schema-valid. */
export const ProcesVerbalPropositionListNode = Node.create({
  name: 'propositionListBlock',
  group: 'block',
  content: 'propositionBlock+',
  parseHTML: () => [{ tag: 'ol[data-block-type="proposition-list"]' }],
  renderHTML: ({ HTMLAttributes }) =>
    // oxfmt-ignore
    ['ol', mergeAttributes(HTMLAttributes, { 'data-block-type': 'proposition-list', class: 'doc-block__proposition-list' }), 0],
});
