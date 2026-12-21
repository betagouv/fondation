import type { Editor } from '@tiptap/core';
import type { Node as ProseMirrorNode, ResolvedPos } from '@tiptap/pm/model';

// a block holding only media counts as a paragraph: once they are gone, the editor puts an empty one in their place
function textBlockStarts(doc: ProseMirrorNode): number[] {
  const starts: number[] = [];
  doc.descendants((node, pos) => {
    const holdsOnlyMedia = node.childCount > 0 && node.children.every((child) => child.isLeaf);
    if (node.isTextblock || holdsOnlyMedia) starts.push(pos + 1);
  });
  return starts;
}

/** for a text that differs only by its media: the caret stays in its paragraph, whatever left before it */
export function replaceContent(editor: Editor, content: string) {
  const { $from, $to } = editor.state.selection;
  const formerStarts = textBlockStarts(editor.state.doc);

  editor
    .chain()
    // a space at the end of a paragraph would otherwise go
    .setContent(content, { emitUpdate: false, parseOptions: { preserveWhitespace: true } })
    .command(({ commands, tr }) => {
      // a selected image or table cell is no caret to give back
      if (!$from.parent.isTextblock || !$to.parent.isTextblock) return true;

      const starts = textBlockStarts(tr.doc);
      const moved = ($pos: ResolvedPos) => starts[formerStarts.indexOf($pos.start())]! + $pos.parentOffset;
      return commands.setTextSelection({ from: moved($from), to: moved($to) });
    })
    .run();
}
