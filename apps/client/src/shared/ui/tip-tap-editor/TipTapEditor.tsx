import { EditorContent, EditorContext, useEditor, type EditorContextValue } from '@tiptap/react';
import clsx from 'clsx';
import {
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from 'react';
import { useIntl } from 'react-intl';
import { useDebouncedCallback } from 'use-debounce';

import { useBeforeUnloadOrUnmount } from '@/shared/hooks/useBeforeUnload';
import { useRequestFailure } from '@/shared/hooks/useRequestFailure';
import { useToasts } from '@/shared/ui/toast';

import { type EditorFeatures, IMAGE_MIME_TYPES } from './extensions/constant';
import type { FilesUploader } from './extensions/editor-file-uploader';
import { withoutUnreachableImages } from './extensions/pasted-images';
import { useTipTapExtensions } from './extensions/useTipTapExtensions';
import { MenuBar } from './MenuBar';
import { replaceContent } from './replace-content';
import { type SaveStatus, SaveStatusNotice } from './SaveStatusNotice';
import { SCREENSHOT_FAILURES, type UploadFailures } from './upload-failures';

export type TipTapEditorHandle = {
  /** does nothing once the editor holds something else than `from`, such as a keystroke not told yet */
  replaceContent: (props: { from: string; to: string }) => void;
};

type TipTapEditorProps = {
  ariaLabelledby: string;
  features?: EditorFeatures;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  ref?: Ref<TipTapEditorHandle>;
  /** what the toolbar shows at its right end, such as a way to the preview */
  toolbarEnd?: ReactNode;
  /** a constant: a new object at each render would rebuild the editor */
  uploadFailures?: UploadFailures;
  uploadFiles?: FilesUploader;
  value: string | undefined;
} & (
  | {
      /** every change reaches `onChange` at once and the caller saves it when it decides to */
      autosave: false;
    }
  | {
      autosave?: true;
      onRetry: (() => void) | undefined;
      /** the state of the last save the caller sent: only the answer of the API tells the text saved */
      saveStatus: SaveStatus;
    }
);

export const TipTapEditor = (props: TipTapEditorProps) => {
  const {
    ariaLabelledby,
    features = 'text',
    onChange,
    readOnly,
    toolbarEnd,
    uploadFailures = SCREENSHOT_FAILURES,
    uploadFiles,
    value,
  } = props;
  const autosave = props.autosave === false ? null : props;
  const { formatList, formatMessage } = useIntl();
  const toasts = useToasts();
  const formats = useMemo(
    () => ({
      formats: formatList(
        IMAGE_MIME_TYPES.map((type) => type.split('/')[1]),
        { type: 'disjunction' },
      ),
    }),
    [formatList],
  );
  const describeFailure = useRequestFailure(uploadFailures, formats);
  const uploadFilesOrTell = useMemo<FilesUploader | undefined>(
    () =>
      uploadFiles &&
      ((files) =>
        uploadFiles(files).catch((error: unknown) => {
          toasts.error({
            description: describeFailure(error),
            title: formatMessage({ defaultMessage: "Le fichier n'a pas pu être ajouté" }),
          });
          throw error;
        })),
    [describeFailure, formatMessage, toasts, uploadFiles],
  );
  const extensions = useTipTapExtensions({ features, uploadFiles: uploadFilesOrTell });

  const [isWaiting, setIsWaiting] = useState(false);
  const onChangeDebounced = useDebouncedCallback(
    (next: string) => {
      setIsWaiting(false);
      onChange?.(next);
    },
    autosave ? 2_000 : 0,
  );
  // words typed just before the text turned read-only, never sent
  const [isDropped, setIsDropped] = useState(false);
  const onUpdate = useCallback(
    (value: string) => {
      setIsDropped(false);
      setIsWaiting(true);
      onChangeDebounced(value);
    },
    [onChangeDebounced],
  );

  const shownStatus: SaveStatus | null =
    autosave && (isWaiting ? 'saving' : isDropped ? 'failed' : autosave.saveStatus);

  const editor = useEditor({
    content: value,
    editable: !readOnly,
    editorProps: {
      attributes: { 'aria-labelledby': ariaLabelledby },
      transformPastedHTML: (pasted) => {
        const { dropped, html } = withoutUnreachableImages(pasted);
        if (dropped > 0) {
          toasts.error({
            description: formatMessage({
              defaultMessage:
                'Une image copiée depuis une autre application, comme Notion, ne vient pas avec le texte. Ajoutez chaque image en collant ou en glissant le fichier lui-même.',
            }),
            title: formatMessage(
              {
                defaultMessage:
                  "{count, plural, one {Une image n'a pas été collée} other {# images n'ont pas été collées}}",
              },
              { count: dropped },
            ),
          });
        }
        return html;
      },
    },
    extensions,
    onUpdate: ({ editor }) => {
      // the ids given to the titles on creation change the document without anyone writing
      if (!editor.isInitialized) return;
      onUpdate(editor.getHTML());
    },
  });

  // a text turned read-only, as when its session was archived meanwhile, stays on screen to be copied but is no longer sent
  useEffect(() => {
    // false: the update the editor would emit sends the text again
    editor.setEditable(!readOnly, false);
    if (!readOnly) return;
    if (onChangeDebounced.isPending()) setIsDropped(true);
    onChangeDebounced.cancel();
    setIsWaiting(false);
  }, [editor, onChangeDebounced, readOnly]);

  useBeforeUnloadOrUnmount(() => {
    onChangeDebounced.flush();
  });

  useImperativeHandle(
    props.ref,
    () => ({
      replaceContent({ from, to }) {
        if (editor.getHTML() === from) replaceContent(editor, to);
      },
    }),
    [editor],
  );

  const providerValue = useMemo((): EditorContextValue => ({ editor }), [editor]);

  const onRetry = autosave?.onRetry;
  // the button leaves as soon as the text is sent again: the focus goes back to the text rather than to the page
  const retryAndWrite =
    onRetry &&
    (() => {
      onRetry();
      editor.commands.focus();
    });

  return (
    <EditorContext.Provider value={providerValue}>
      <div
        className={clsx(
          'fr-p-4v bg-(--background-default-grey)',
          readOnly &&
            '[&_.ProseMirror]:cursor-not-allowed [&_.ProseMirror]:bg-(--background-contrast-grey) [&_.ProseMirror]:outline-(--border-disabled-grey)',
        )}
      >
        {!readOnly && <MenuBar end={toolbarEnd} features={features} />}
        <EditorContent editor={editor} />
        {/* a read-only text not saved still says so: the member copies it rather than believes it kept */}
        {autosave && shownStatus && (!readOnly || shownStatus === 'failed') && (
          <SaveStatusNotice onRetry={readOnly ? undefined : retryAndWrite} status={shownStatus} />
        )}
      </div>
    </EditorContext.Provider>
  );
};
