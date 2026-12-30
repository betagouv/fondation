import { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';

import { tipTapNodeToHtml } from '@/features/documents/components/blocks/tiptap-node-to-html';

import type { OrdreDuJourBlocksModel } from './blocks/ordre-du-jour-blocks.model';
import type { OrdreDuJourBlock } from './blocks/ordre-du-jour-blocks.type';
import { OrdreDuJourPropositionBlock } from './blocks/OrdreDuJourPropositionBlock';
import { ordreDuJourInlineExtensions, buildOrdreDuJourExtensions } from './ordre-du-jour-tiptap-extensions';

// ProseMirror flushes the DOM after a timeout: an editor left alive fires it once jsdom is torn down
const editors: Editor[] = [];
afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

function editorWith(html: string): Editor {
  const block: OrdreDuJourBlock = {
    edited: false,
    editedAt: null,
    editedBy: null,
    generatedHtml: html,
    html,
    id: '1',
    kind: 'proposition',
    outdated: false,
    propositionId: 'proposition-1',
    rapporteurs: [],
    weight: 1,
  };
  const model = { onEditorUpdate: () => {} } as unknown as OrdreDuJourBlocksModel;

  const editor = new Editor({
    content: {
      content: OrdreDuJourPropositionBlock.map('ordreDuJour', block, ordreDuJourInlineExtensions),
      type: 'doc',
    },
    element: document.createElement('div'),
    extensions: buildOrdreDuJourExtensions(model),
  });
  editors.push(editor);
  return editor;
}

function blockHtml(editor: Editor): string {
  return tipTapNodeToHtml(editor.state.doc.firstChild!, editor.schema);
}

describe('ordre du jour editor', () => {
  it('breaks the line within the proposition on Enter', () => {
    const editor = editorWith('<strong>Mme GAMBIN</strong>, substitute');
    editor.commands.setTextSelection(11);

    editor.commands.keyboardShortcut('Enter');

    expect(editor.state.doc.childCount).toBe(1);
    expect(blockHtml(editor)).toBe('<strong>Mme GAMBIN</strong><br>, substitute');
  });

  it('keeps the line breaks already written', () => {
    expect(blockHtml(editorWith('Mme GAMBIN<br>substitute'))).toBe('Mme GAMBIN<br>substitute');
  });
});
