import { generateHTML, generateJSON } from '@tiptap/core';
import clsx from 'clsx';
import React from 'react';
import { FormattedMessage } from 'react-intl';

import { useSummary } from '@/features/summary/context/SummaryContext';
import { useSummaryAutosave } from '@/features/summary/hooks/useSummaryAutosave';
import { DetailsCard } from '@/shared/ui/details';
import { lowerTitles, useTipTapExtensions } from '@/shared/ui/tip-tap-editor';

import { SummaryEditor } from './SummaryEditor';

export function SummaryContentCard() {
  const { canWriteSummary, summary } = useSummary();
  const content = useSummaryAutosave();
  const isWritable = canWriteSummary && !summary.isArchived;
  // a summary refused stays in the editor as long as its text is not saved: its writer copies it rather than loses it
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
          <SummaryEditor content={content} readOnly={!isWritable} />
        ) : (
          <SummaryContent content={summary.summary.content} />
        )}
      </div>
    </DetailsCard>
  );
}

function SummaryContent(props: { content: string }) {
  const extensions = useTipTapExtensions();
  const html = React.useMemo(
    () => lowerTitles(generateHTML(generateJSON(props.content, extensions), extensions), { by: 2 }),
    [extensions, props.content],
  );

  // the round trip through the editor schema drops whatever the editor cannot produce, scripts included
  return <article className="fondation-rich-text" dangerouslySetInnerHTML={{ __html: html }} />;
}
