import Button from '@codegouvfr/react-dsfr/Button';
import { generateHTML, generateJSON } from '@tiptap/core';
import { type Ref, useCallback, useMemo } from 'react';
import { defineMessage, FormattedMessage } from 'react-intl';

import {
  type FilesUploader,
  TipTapEditor,
  type TipTapEditorHandle,
  type UploadFailures,
  useTipTapExtensions,
} from '@/shared/ui/tip-tap-editor';
import { type HelpPageEnum, useIncludeFilesInHelpPageContentMutation } from '@queries/help.queries';

// see IMAGE_MAX_BYTES and VIDEO_MAX_BYTES in apps/api/src/modules/help/infrastructure/help.dto.ts
const REFUSED = defineMessage({
  defaultMessage: 'Une image pèse 5 Mo au plus, une vidéo mp4 ou webm 50 Mo au plus.',
});
const UPLOAD_FAILURES: UploadFailures = {
  refused: REFUSED,
  timeout: defineMessage({
    defaultMessage: "L'envoi a dépassé 5 minutes : la connexion est trop lente pour ce fichier.",
  }),
  tooLarge: REFUSED,
};

export function HelpPageEditor(props: {
  ariaLabelledby: string;
  content: string;
  /** null once the writing matches the page again */
  onDraftChange: (draft: string | null) => void;
  onPreview: () => void;
  page: HelpPageEnum;
  ref?: Ref<TipTapEditorHandle>;
}) {
  const { content, onDraftChange, page } = props;
  const { mutateAsync: includeFiles } = useIncludeFilesInHelpPageContentMutation();
  // the stored html loses what the editor writes for itself, such as the class of a callout: the editor's own rendering is the reference
  const extensions = useTipTapExtensions({ features: 'page' });
  const baseline = useMemo(
    () => generateHTML(generateJSON(content, extensions), extensions),
    [content, extensions],
  );

  const uploadFiles: FilesUploader = useCallback(
    async (files: readonly File[]) => {
      const { items } = await includeFiles({ files, page });
      return items.map(({ id, name, url }) => ({ id, name, url: new URL(url) }));
    },
    [includeFiles, page],
  );

  const onChange = useCallback(
    (next: string) => onDraftChange(next === baseline ? null : next),
    [baseline, onDraftChange],
  );

  // the frame of the tabs already outlines the editor
  return (
    <div className="[&_.ProseMirror]:min-h-[60vh] [&_.ProseMirror]:outline-none! [&>div]:pt-0!">
      <TipTapEditor
        ariaLabelledby={props.ariaLabelledby}
        autosave={false}
        features="page"
        onChange={onChange}
        ref={props.ref}
        toolbarEnd={
          <Button
            iconId="fr-icon-eye-line"
            onClick={props.onPreview}
            priority="tertiary no outline"
            size="small"
          >
            <FormattedMessage defaultMessage="Aperçu" />
          </Button>
        }
        uploadFailures={UPLOAD_FAILURES}
        uploadFiles={uploadFiles}
        value={content}
      />
    </div>
  );
}
