import type { Editor, JSONContent } from '@tiptap/core';
import { useEditor } from '@tiptap/react';
import { useEffect, useMemo } from 'react';
import { useDebouncedCallback } from 'use-debounce';

import { OrdreDuJourBlocksModel } from '../blocks/ordre-du-jour-blocks.model';
import { OrdreDuJourPropositionBlock } from '../blocks/OrdreDuJourPropositionBlock';
import { ordreDuJourInlineExtensions, buildOrdreDuJourExtensions } from '../ordre-du-jour-tiptap-extensions';

export function useOrdreDuJourEditor(model: OrdreDuJourBlocksModel) {
  const extensions = useMemo(() => buildOrdreDuJourExtensions(model), [model]);

  const content = modelToDoc(model);
  // short enough for the save button to light up as the reader stops typing, long enough
  // to spare a diff of every block on each keystroke. Nothing reaches the server here.
  const onUpdate = useDebouncedCallback(
    ({ editor }: { editor: Editor }) => model.onEditorUpdate(editor),
    200,
  );

  useEffect(
    () => () => {
      onUpdate.flush();
    },
    [onUpdate],
  );

  const editor = useEditor({
    content,
    extensions,
    onCreate: ({ editor }) => model.withEditor(editor),
    onUpdate,
  });

  return { editor, flushUpdates: () => onUpdate.flush() };
}

function modelToDoc({ ordreDuJourId, blocks }: OrdreDuJourBlocksModel): JSONContent {
  const sorted = blocks.toSorted((a, b) => a.weight - b.weight);

  const content = sorted.flatMap((block) =>
    OrdreDuJourPropositionBlock.map(ordreDuJourId, block, ordreDuJourInlineExtensions),
  );

  return { content, type: 'doc' };
}
