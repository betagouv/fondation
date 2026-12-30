import { useCallback, useImperativeHandle, useState, type RefObject } from 'react';
import { useIntl } from 'react-intl';
import { generatePath, useNavigate } from 'react-router';

import { DocumentBlocksEditor } from '@/features/documents/components/DocumentBlocksEditor';
import { useToasts } from '@/shared/ui/toast';
import { ROUTE_PATHS } from '@/utils/route-path.utils';

import { OrdreDuJourBlocksModel, OrdreDuJourEmptied } from './blocks/ordre-du-jour-blocks.model';
import type { OrdreDuJourBlock } from './blocks/ordre-du-jour-blocks.type';
import { OrdreDuJourPropositionBlock } from './blocks/OrdreDuJourPropositionBlock';
import { useOrdreDuJourEditor } from './hooks/useOrdreDuJourEditor';

const EMPTIED_TOAST = 'ordre-du-jour-emptied';

export type OrdreDuJourDocumentEditorHandle = {
  discard: () => void;
  save: () => Promise<{ hasRemovedPropositions: boolean }>;
};

export function OrdreDuJourDocumentEditor(props: {
  blocks: readonly OrdreDuJourBlock[];
  handleRef?: RefObject<OrdreDuJourDocumentEditorHandle | null>;
  onDirtyChange?: (isDirty: boolean) => void;
  onPendingRevalidationChange?: (pending: { others: number; propositions: number }) => void;
  ordreDuJourId: string;
  sessionId: string;
  withPreview?: boolean;
}) {
  const navigate = useNavigate();
  const toasts = useToasts();
  const { formatMessage } = useIntl();

  const { onDirtyChange, sessionId, withPreview = true } = props;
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
      new OrdreDuJourBlocksModel({
        blocks: props.blocks,
        onDirtyChange: trackDirty,
        ordreDuJourId: props.ordreDuJourId,
      }),
  );
  const { editor, flushUpdates } = useOrdreDuJourEditor(model);

  // the staging is debounced: it has to run before saving, or the last keystrokes stay behind
  const save = useCallback(async () => {
    flushUpdates();
    try {
      const saved = await model.save();
      toasts.close(EMPTIED_TOAST);

      return saved;
    } catch (error) {
      if (error instanceof OrdreDuJourEmptied) {
        toasts.error({
          action: {
            label: formatMessage({ defaultMessage: 'Voir les documents de la session' }),
            onClick: () => navigate(generatePath(ROUTE_PATHS.SG.GDS.SESSION_ID_DOCUMENTS, { sessionId })),
          },
          description: formatMessage({
            defaultMessage:
              'Pour le supprimer, ouvrez la liste des documents de la session. Sinon, cliquez sur Annuler les changements pour revenir au dernier enregistrement.',
          }),
          id: EMPTIED_TOAST,
          title: formatMessage({ defaultMessage: 'Un ordre du jour ne peut pas être vide' }),
        });
      }

      throw error;
    }
  }, [flushUpdates, formatMessage, model, navigate, sessionId, toasts]);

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
        generatePath(ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_PREVIEW, {
          ordreDuJourId: model.ordreDuJourId,
          sessionId,
        }),
      ),
    [model.ordreDuJourId, navigate, sessionId],
  );

  return (
    <DocumentBlocksEditor
      editor={editor}
      onPendingRevalidationChange={props.onPendingRevalidationChange}
      onPreview={withPreview ? onPreview : undefined}
      previewDisabledReason={
        isDirty
          ? formatMessage({
              defaultMessage: "Enregistrez vos changements pour accéder à l'aperçu",
            })
          : undefined
      }
      propositionBlockName={OrdreDuJourPropositionBlock.name}
    />
  );
}
