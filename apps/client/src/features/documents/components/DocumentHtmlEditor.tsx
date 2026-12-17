import Button from '@codegouvfr/react-dsfr/Button';
import Bold from '@tiptap/extension-bold';
import Document from '@tiptap/extension-document';
import HardBreak from '@tiptap/extension-hard-break';
import Heading from '@tiptap/extension-heading';
import Italic from '@tiptap/extension-italic';
import { Link } from '@tiptap/extension-link';
import { BulletList, ListItem, OrderedList } from '@tiptap/extension-list';
import { Paragraph } from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import { UndoRedo } from '@tiptap/extensions';
import { EditorContent, EditorContext, useEditor } from '@tiptap/react';
import clsx from 'clsx';
import { useCallback, useMemo } from 'react';
import { FormattedMessage } from 'react-intl';
import { useDebouncedCallback } from 'use-debounce';

import {
  BoldButton,
  BulletListButton,
  HeadingButton,
  type HeadingLevel,
  ItalicButton,
  RedoButton,
  UndoButton,
} from '@/shared/ui/tip-tap-editor';
import { Tooltip } from '@/shared/ui/tooltip';

import { DOCUMENT_CONTENT_CLASSES } from './document-content';

function extractEditableContent(html: string | undefined | null): string {
  const doc = new DOMParser().parseFromString(html ?? '', 'text/html');
  return doc.querySelector('[data-editable-content]')?.innerHTML ?? '';
}

function useContentReinjector(originalHtml: string | undefined | null) {
  const parsedDoc = useMemo(
    () => new DOMParser().parseFromString(originalHtml ?? '', 'text/html'),
    [originalHtml],
  );

  return useCallback(
    (updatedContent: string) => {
      const editableNode = parsedDoc.querySelector('[data-editable-content]');
      if (editableNode) editableNode.innerHTML = updatedContent;
      return `<!doctype html>${parsedDoc.documentElement.outerHTML}`;
    },
    [parsedDoc],
  );
}

export function DocumentHtmlEditor(props: {
  /** the headings a template styles on its own that the toolbar lets an agent set back */
  headings?: readonly { label: string; level: HeadingLevel }[];
  html: string | undefined | null;
  onHtmlChange: (fullHtml: string) => void;
  onPreview?: () => void;
  previewDisabledReason?: string;
  title: string;
}) {
  const { onPreview, previewDisabledReason } = props;
  const reinjectContent = useContentReinjector(props.html);
  const debouncedOnChange = useDebouncedCallback(props.onHtmlChange, 600);

  const editor = useEditor({
    content: extractEditableContent(props.html),
    extensions: [
      Document,
      Paragraph,
      Text,
      Bold,
      HardBreak,
      Italic,
      // keeps the links of a template without turning a typed or pasted address into one: no button adds a link
      Link.configure({
        autolink: false,
        HTMLAttributes: { rel: null, target: null },
        // the API keeps only a web address: a link to anything else would vanish on saving
        isAllowedUri: (url, ctx) => /^https?:\/\//i.test(url) && ctx.defaultValidate(url),
        linkOnPaste: false,
        openOnClick: false,
        shouldAutoLink: () => false,
      }),
      UndoRedo,
      BulletList,
      ListItem,
      Heading,
      OrderedList,
    ],
    onUpdate: ({ editor }) => {
      debouncedOnChange(reinjectContent(editor.getHTML()));
    },
  });

  return (
    <div className="mx-auto max-w-3xl rounded border border-solid border-(--border-default-grey) bg-(--background-default-grey)">
      <EditorContext value={{ editor }}>
        <div className="fr-p-2v sticky top-[calc(var(--fondation-banner-height)+var(--document-bar-offset))] z-10 flex items-center gap-2 border-x-0 border-t-0 border-b border-solid border-(--border-default-grey) bg-(--background-default-grey)">
          <BoldButton />
          <ItalicButton />
          <BulletListButton />
          {props.headings?.map(({ label, level }) => (
            <HeadingButton key={level} label={label} level={level} />
          ))}
          <div className="fr-mx-1v w-px self-stretch bg-(--border-default-grey)" />
          <UndoButton />
          <RedoButton />
          {onPreview && (
            <Tooltip className="ml-auto" focusable={!!previewDisabledReason} label={previewDisabledReason}>
              <Button
                // a disabled button swallows the pointer, and the tooltip would never open
                className={clsx({ 'pointer-events-none': !!previewDisabledReason })}
                disabled={!!previewDisabledReason}
                iconId="fr-icon-eye-line"
                iconPosition="right"
                onClick={onPreview}
                priority="tertiary no outline"
                size="small"
              >
                <FormattedMessage defaultMessage="Retour à l'aperçu" />
              </Button>
            </Tooltip>
          )}
        </div>
      </EditorContext>

      <EditorContent
        className={clsx('fr-p-4v min-h-[75svh] [&_.tiptap]:outline-none', DOCUMENT_CONTENT_CLASSES)}
        editor={editor}
      />
    </div>
  );
}
