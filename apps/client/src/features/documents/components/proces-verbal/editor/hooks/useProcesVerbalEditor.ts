import type { AnyExtension, Editor, JSONContent } from '@tiptap/core';
import { useEditor } from '@tiptap/react';
import { useEffect, useMemo } from 'react';
import { useDebouncedCallback } from 'use-debounce';

import { ProcesVerbalBlocksModel } from '../blocks/proces-verbal-blocks.model';
import { ProcesVerbalConclusionBlock } from '../blocks/ProcesVerbalConclusionBlock';
import { ProcesVerbalIntroBlock } from '../blocks/ProcesVerbalIntroBlock';
import { ProcesVerbalPropositionBlock } from '../blocks/ProcesVerbalPropositionBlock';
import { ProcesVerbalSectionIntroBlock } from '../blocks/ProcesVerbalSectionIntroBlock';
import { ProcesVerbalSectionTitleBlock } from '../blocks/ProcesVerbalSectionTitleBlock';
import { buildProcesVerbalExtensions } from '../proces-verbal-tiptap-extensions';
import { assertNever } from '@/utils/types.util';

export function useProcesVerbalEditor(model: ProcesVerbalBlocksModel) {
  const extensions = useMemo(() => buildProcesVerbalExtensions(model), [model]);

  const content = modelToDoc(model, extensions);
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

function modelToDoc(
  { procesVerbalId, blocks }: ProcesVerbalBlocksModel,
  extensions: AnyExtension[],
): JSONContent {
  const sorted = blocks.toSorted((a, b) => a.weight - b.weight);

  const content: JSONContent[] = [];
  let currentPropositionList: { type: 'propositionListBlock'; content: JSONContent[] } | undefined;

  for (const block of sorted) {
    if (ProcesVerbalPropositionBlock.handles(block)) {
      if (!currentPropositionList) {
        currentPropositionList = { content: [], type: 'propositionListBlock' };
      }

      currentPropositionList.content.push(
        ...ProcesVerbalPropositionBlock.map(procesVerbalId, block, extensions),
      );
      continue;
    } else {
      if (ProcesVerbalIntroBlock.handles(block)) {
        content.push(...ProcesVerbalIntroBlock.map(procesVerbalId, block, extensions));
        continue;
      }

      if (currentPropositionList) {
        content.push(currentPropositionList);
        currentPropositionList = undefined;
      }

      if (ProcesVerbalConclusionBlock.handles(block)) {
        content.push(...ProcesVerbalConclusionBlock.map(procesVerbalId, block, extensions));
        continue;
      }

      if (ProcesVerbalSectionTitleBlock.handles(block)) {
        content.push(...ProcesVerbalSectionTitleBlock.map(block));
        continue;
      }

      if (ProcesVerbalSectionIntroBlock.handles(block)) {
        content.push(...ProcesVerbalSectionIntroBlock.map(block, extensions));
        continue;
      }
    }

    return assertNever(block);
  }

  if (currentPropositionList) content.push(currentPropositionList);

  return { content, type: 'doc' };
}
