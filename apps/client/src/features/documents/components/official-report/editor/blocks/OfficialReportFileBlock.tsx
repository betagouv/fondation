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

import { type OfficialReportBlock } from './official-report-blocks.type';
import { OfficialReportFileNote } from './OfficialReportFileNote';

type JsonOfficialReportFileBlock = Extract<OfficialReportBlock, { kind: 'file' }>;
export const OfficialReportFileBlock = {
  block: 'file' satisfies OfficialReportBlock['kind'],
  name: 'fileBlock',

  handles(block: OfficialReportBlock): block is JsonOfficialReportFileBlock {
    return block.kind === this.block;
  },

  map(
    officialReportId: string,
    block: JsonOfficialReportFileBlock,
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
          nominationFileId: block.nominationFileId,
          note: block.note,
          officialReportId,
          ordreDuJourEditedAt: block.ordreDuJourEditedAt,
          ordreDuJourEditedBy: block.ordreDuJourEditedBy,
          ordreDuJourHtml: block.ordreDuJourHtml,
          ordreDuJourId: block.ordreDuJourId,
          outdated: block.outdated,
        },
        content: generateJSON(block.html, extensions).content,
      },
    ];
  },
};

function FileBlockView(props: ReactNodeViewProps) {
  const {
    ordreDuJourEditedAt,
    ordreDuJourEditedBy,
    ordreDuJourId,
    edited,
    editedAt,
    editedBy,
    fromOrdreDuJour,
    name,
    nominationFileId,
    note,
    officialReportId,
    outdated,
  } = props.node.attrs;
  const { sessionId } = useParams<{ sessionId: string }>();
  const { pathname } = useLocation();

  return (
    <NodeViewWrapper
      className={clsx('doc-block doc-block--file', {
        'doc-block--warning': (outdated || note?.outdatedBy) && nominationFileId,
      })}
      data-block-type="file"
    >
      <div className={clsx('doc-block__read-only', { 'doc-block--edited': edited })} contentEditable={false}>
        {edited && (
          <DocBlockEditedBadge
            editedAt={editedAt}
            editedBy={editedBy}
            fromOrdreDuJour={fromOrdreDuJour}
            ordreDuJourEditedAt={ordreDuJourEditedAt}
            ordreDuJourEditedBy={ordreDuJourEditedBy}
            place="officialReport"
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
              state: { officialReportPath: pathname },
              to: generatePath(ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_EDIT, { ordreDuJourId, sessionId }),
            }}
            priority="tertiary no outline"
            size="small"
          >
            <FormattedMessage defaultMessage="Corriger le bloc dans l'ODJ" />
          </Button>
        </div>
      )}

      {nominationFileId && officialReportId && sessionId && (
        <OfficialReportFileNote
          name={name}
          nominationFileId={nominationFileId}
          note={note}
          officialReportId={officialReportId}
          onDraftChange={(html) => props.editor.commands.draftFileNote(nominationFileId, html)}
          onStored={(stored) => {
            const pos = props.getPos();
            if (pos == null) return;

            // the note is already stored: undoing the report's text must not bring an older one back
            props.editor.view.dispatch(
              props.editor.state.tr.setNodeAttribute(pos, 'note', stored).setMeta('addToHistory', false),
            );
          }}
          sessionId={sessionId}
        />
      )}

      <DocBlockDriftBanner {...props} acknowledgeable={false} />
    </NodeViewWrapper>
  );
}

export const OfficialReportFileBlockNode = Node.create({
  name: OfficialReportFileBlock.name,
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
    nominationFileId: { default: null },
    note: { default: null, rendered: false },
    officialReportId: { default: null, rendered: false },
    ordreDuJourEditedAt: { default: null, rendered: false },
    ordreDuJourEditedBy: { default: null, rendered: false },
    ordreDuJourHtml: { default: null, rendered: false },
    ordreDuJourId: { default: null, rendered: false },
    outdated: { default: false },
  }),
  parseHTML: () => [{ tag: 'fon-block-file' }],
  renderHTML: ({ HTMLAttributes }) =>
    // oxfmt-ignore
    ['fon-block-file', mergeAttributes(HTMLAttributes), 0],

  addNodeView: () => ReactNodeViewRenderer(FileBlockView, { selectedOnTextSelection: true, as: 'li' }),
});

/** Ordered container for the file blocks — a valid `fileBlock+` parent so undo/redo stay schema-valid. */
export const OfficialReportFileListNode = Node.create({
  name: 'fileListBlock',
  group: 'block',
  content: 'fileBlock+',
  parseHTML: () => [{ tag: 'ol[data-block-type="file-list"]' }],
  renderHTML: ({ HTMLAttributes }) =>
    // oxfmt-ignore
    ['ol', mergeAttributes(HTMLAttributes, { 'data-block-type': 'file-list', class: 'doc-block__file-list' }), 0],
});
