import { useCallback, useImperativeHandle, useState, type RefObject } from 'react';
import { defineMessage, useIntl, type IntlShape, type MessageDescriptor } from 'react-intl';
import { generatePath, useNavigate } from 'react-router';

import { plainText } from '@/features/documents/components/blocks/proposed-text';
import { DocumentBlocksEditor } from '@/features/documents/components/DocumentBlocksEditor';
import { useToasts } from '@/shared/ui/toast';
import { ROUTE_PATHS } from '@/utils/route-path.utils';

import './blocks.css';
import {
  ProcesVerbalBlockEmptied,
  ProcesVerbalBlocksModel,
  type ProcesVerbalEditionBlockState,
} from './blocks/proces-verbal-blocks.model';
import type { ProcesVerbalBlock } from './blocks/proces-verbal-blocks.type';
import { ProcesVerbalConclusionBlock } from './blocks/ProcesVerbalConclusionBlock';
import { ProcesVerbalIntroBlock } from './blocks/ProcesVerbalIntroBlock';
import { ProcesVerbalPropositionBlock } from './blocks/ProcesVerbalPropositionBlock';
import { useProcesVerbalEditor } from './hooks/useProcesVerbalEditor';

const EMPTIED_PART: Record<ProcesVerbalEditionBlockState['kind'], MessageDescriptor> = {
  conclusion: defineMessage({ defaultMessage: 'La conclusion est vide' }),
  intro: defineMessage({ defaultMessage: "L'introduction est vide" }),
  proposition: defineMessage({ defaultMessage: 'Une proposition est vide' }),
  'section-intro': defineMessage({ defaultMessage: "Le texte d'une section est vide" }),
  'section-title': defineMessage({ defaultMessage: 'Un titre de section est vide' }),
};

const NAMED_PROPOSITION = defineMessage({ defaultMessage: '{sentence} : cette proposition est vide' });

const EMPTIED_TOAST = 'proces-verbal-block-emptied';

const OTHER_DRIFTING_BLOCKS = [ProcesVerbalIntroBlock.name, ProcesVerbalConclusionBlock.name];

function emptiedPartOf(
  error: ProcesVerbalBlockEmptied,
  stored: readonly ProcesVerbalBlock[],
  formatMessage: IntlShape['formatMessage'],
): string {
  const { emptied } = error;

  if (emptied.kind === 'proposition') {
    const held = stored.find(
      (block) => block.kind === 'proposition' && block.propositionId === emptied.propositionId,
    );
    const sentence = held && 'html' in held ? plainText(held.html).trim() : '';

    if (sentence) {
      const name = sentence.split(',')[0]!.trim();
      return formatMessage(NAMED_PROPOSITION, {
        sentence: name.length > 48 ? `${name.slice(0, 48)}…` : name,
      });
    }
  }

  return formatMessage(EMPTIED_PART[emptied.kind]);
}

export type ProcesVerbalDocumentEditorHandle = {
  discard: () => void;
  save: () => Promise<void>;
};

export function ProcesVerbalDocumentEditor(props: {
  blocks: readonly ProcesVerbalBlock[];
  handleRef?: RefObject<ProcesVerbalDocumentEditorHandle | null>;
  onDirtyChange?: (isDirty: boolean) => void;
  onPendingRevalidationChange?: (pending: { others: number; propositions: number }) => void;
  procesVerbalId: string;
  sessionId: string;
}) {
  const navigate = useNavigate();
  const toasts = useToasts();
  const { formatMessage } = useIntl();

  const { onDirtyChange, sessionId } = props;
  const [isDirty, setIsDirty] = useState(false);
  const trackDirty = useCallback(
    (dirty: boolean) => {
      setIsDirty(dirty);
      onDirtyChange?.(dirty);
    },
    [onDirtyChange],
  );

  const [model] = useState(
    () =>
      new ProcesVerbalBlocksModel({
        blocks: props.blocks,
        onDirtyChange: trackDirty,
        procesVerbalId: props.procesVerbalId,
      }),
  );
  const { editor, flushUpdates } = useProcesVerbalEditor(model);

  // the staging is debounced: it has to run before saving, or the last keystrokes stay behind
  const save = useCallback(async () => {
    flushUpdates();
    try {
      await model.save();
      toasts.close(EMPTIED_TOAST);
    } catch (error) {
      if (error instanceof ProcesVerbalBlockEmptied) {
        toasts.error({
          description: formatMessage({
            defaultMessage:
              'Écrivez son texte ou cliquez sur Annuler les changements pour revenir au dernier enregistrement.',
          }),
          id: EMPTIED_TOAST,
          title: emptiedPartOf(error, props.blocks, formatMessage),
        });
      }

      throw error;
    }
  }, [flushUpdates, formatMessage, model, props.blocks, toasts]);

  useImperativeHandle(props.handleRef, () => ({
    discard: () => {
      toasts.close(EMPTIED_TOAST);
      model.discard();
    },
    save,
  }));

  // only the save button writes to the server: leaving with pending changes is the unsaved
  // changes guard's business, which asks before anything is sent
  const onPreview = useCallback(
    async () =>
      navigate(
        generatePath(ROUTE_PATHS.SG.GDS.PROCES_VERBAL_PREVIEW, {
          procesVerbalId: model.procesVerbalId,
          sessionId,
        }),
      ),
    [model.procesVerbalId, navigate, sessionId],
  );

  return (
    <DocumentBlocksEditor
      otherBlockNames={OTHER_DRIFTING_BLOCKS}
      propositionBlockName={ProcesVerbalPropositionBlock.name}
      editor={editor}
      onPendingRevalidationChange={props.onPendingRevalidationChange}
      onPreview={onPreview}
      previewDisabledReason={
        isDirty
          ? formatMessage({ defaultMessage: "Enregistrez vos changements pour accéder à l'aperçu" })
          : undefined
      }
    />
  );
}
