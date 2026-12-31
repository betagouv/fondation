import { useEditorState, type ReactNodeViewProps } from '@tiptap/react';

/**
 * computed from the live `getPos`: the cached position and the strict bounds of tiptap's `props.selected` mislabel
 * the neighbouring block for these `isolating` nodes
 */
export function useBlockActive(props: ReactNodeViewProps): boolean {
  return useEditorState({
    editor: props.editor,
    selector: ({ editor }): boolean => {
      const pos = props.getPos();
      if (pos == null) return false;
      const { from, to } = editor.state.selection;
      return from < pos + props.node.nodeSize && to > pos;
    },
  });
}
