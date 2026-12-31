import { generateHTML, generateJSON } from '@tiptap/core';
import clsx from 'clsx';
import { useMemo } from 'react';
import { FormattedMessage } from 'react-intl';

import { useSynthese } from '@/features/synthese/context/SyntheseContext';
import { useSyntheseAutosave } from '@/features/synthese/hooks/useSyntheseAutosave';
import { DetailsCard } from '@/shared/ui/details';
import { lowerTitles, useTipTapExtensions } from '@/shared/ui/tip-tap-editor';

import { SyntheseEditor } from './SyntheseEditor';

export function SyntheseContentCard() {
  const { canWriteSynthese, synthese } = useSynthese();
  const content = useSyntheseAutosave();
  const isWritable = canWriteSynthese && !synthese.isArchived;
  // a synthèse refused stays in the editor as long as its text is not saved: its writer copies it rather than loses it
  const isEdited = isWritable || content.unsavedText !== undefined;

  return (
    <DetailsCard>
      <h2 className="fr-h6" id="synthese-title">
        <FormattedMessage defaultMessage="Synthèse" />
      </h2>

      <div
        className={clsx(isEdited ? '-mt-8 [&_.ProseMirror]:min-h-60' : 'fr-p-4v bg-(--background-alt-grey)')}
      >
        {isEdited ? (
          <SyntheseEditor content={content} readOnly={!isWritable} />
        ) : (
          <SyntheseContent content={synthese.synthese.content} />
        )}
      </div>
    </DetailsCard>
  );
}

function SyntheseContent(props: { content: string }) {
  const extensions = useTipTapExtensions();
  const html = useMemo(
    () => lowerTitles(generateHTML(generateJSON(props.content, extensions), extensions), { by: 2 }),
    [extensions, props.content],
  );

  // the round trip through the editor schema drops whatever the editor cannot produce, scripts included
  return <article className="fondation-rich-text" dangerouslySetInnerHTML={{ __html: html }} />;
}
