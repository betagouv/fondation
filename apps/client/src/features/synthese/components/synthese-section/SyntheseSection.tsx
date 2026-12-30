import Button from '@codegouvfr/react-dsfr/Button';
import * as Sentry from '@sentry/react';
import { useMemo, useState, type ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';

import { useIsSg } from '@/features/auth/hooks/roles.hook';
import { SyntheseReaderSelector } from '@/features/synthese/components/SyntheseReaderSelector';
import { SyntheseContext } from '@/features/synthese/context/SyntheseContext';
import { useOpenSyntheseAttachment } from '@/features/synthese/hooks/useOpenSyntheseAttachment';
import { PrivateContentNotice } from '@/shared/components/private-content-notice';
import { useArchivedSession } from '@/shared/context/archived-session';
import { ExpandableText } from '@/shared/ui/expandable-text';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { useSyntheseQuery } from '@queries/synthese.queries';

import { containsImage, toPlainText } from './synthese-text';
import { SyntheseButton } from './SyntheseButton';

type SyntheseTarget = {
  canRead: boolean;
  hasSynthese: boolean;
  headingLevel?: 2 | 3;
  nominationFileId: string;
  sessionId: string;
  visibility: 'PRIVATE' | 'VISIBLE' | null;
  withOpenLink?: boolean;
};

export function SyntheseSection(props: SyntheseTarget) {
  return (
    <Sentry.ErrorBoundary
      fallback={
        <SyntheseSectionLayout headingLevel={props.headingLevel}>
          <p className="fr-mb-0 text-(--text-mention-grey)">
            <FormattedMessage defaultMessage="La synthèse n'a pas pu être affichée." />
          </p>
        </SyntheseSectionLayout>
      }
    >
      <SyntheseContent {...props} />
    </Sentry.ErrorBoundary>
  );
}

function SyntheseContent(props: SyntheseTarget) {
  const isSg = useIsSg();
  const { isArchived } = useArchivedSession();

  if (props.canRead) return <ReadableSynthese {...props} />;

  if (props.visibility === 'PRIVATE') {
    return (
      <SyntheseSectionLayout headingLevel={props.headingLevel}>
        <PrivateContentNotice />
      </SyntheseSectionLayout>
    );
  }

  const canCreate = !isArchived && !props.hasSynthese && isSg;
  if (!canCreate) return null;

  return (
    <SyntheseSectionLayout action={<SyntheseButton {...props} />} headingLevel={props.headingLevel}>
      <p className="fr-mb-0 text-(--text-mention-grey)">
        <FormattedMessage defaultMessage="Aucune synthèse rédigée" />
      </p>
    </SyntheseSectionLayout>
  );
}

function ReadableSynthese(props: SyntheseTarget) {
  const { nominationFileId, sessionId } = props;
  const { data, isFetching, isLoading, refetch } = useSyntheseQuery({ nominationFileId, sessionId });

  if (isLoading) {
    return (
      <SyntheseSectionLayout headingLevel={props.headingLevel}>
        <p className="fr-mb-0">
          <FormattedMessage defaultMessage="Chargement…" />
        </p>
      </SyntheseSectionLayout>
    );
  }

  if (!data) {
    return (
      <SyntheseSectionLayout headingLevel={props.headingLevel}>
        <div className="flex flex-col items-start gap-2">
          <p className="fr-mb-0 text-(--text-mention-grey)">
            <FormattedMessage defaultMessage="La synthèse n'a pas pu être chargée." />
          </p>
          {/* after a failure, isLoading stays false while retrying: only isFetching shows the attempt */}
          <Button
            className="btn-compact"
            disabled={isFetching}
            onClick={() => refetch()}
            priority="secondary"
            size="small"
          >
            <FormattedMessage defaultMessage="Réessayer" />
          </Button>
        </div>
      </SyntheseSectionLayout>
    );
  }

  const link = ROUTE_PATHS.SYNTHESE.replace(':sessionId', sessionId).replace(':fileId', nominationFileId);

  return (
    <SyntheseContext
      value={{
        canWriteSynthese: data.synthese.canWrite,
        nominationFileId,
        sessionId,
        synthese: data,
      }}
    >
      <SyntheseSectionLayout
        action={
          <div className="flex shrink-0 items-center gap-2">
            <SyntheseReaderSelector
              className="btn-compact"
              iconId="fr-icon-lock-line"
              priority="tertiary"
              rounded={false}
              size="small"
              withCount={false}
            />
            {props.withOpenLink && data.synthese.canWrite && (
              <Button
                className="btn-compact"
                iconId="fr-icon-arrow-right-line"
                iconPosition="right"
                linkProps={{ to: link }}
                priority="secondary"
                size="small"
              >
                <FormattedMessage defaultMessage="Ouvrir" />
              </Button>
            )}
          </div>
        }
        headingLevel={props.headingLevel}
        mention={data.synthese.canWrite && <SharedWithMention count={data.synthese.readers.length} />}
      >
        <SyntheseText
          attachments={data.synthese.attachments}
          content={data.synthese.content}
          nominationFileId={nominationFileId}
          sessionId={sessionId}
        />
      </SyntheseSectionLayout>
    </SyntheseContext>
  );
}

function SyntheseSectionLayout(props: {
  action?: ReactNode;
  children: ReactNode;
  headingLevel?: 2 | 3;
  mention?: ReactNode;
}) {
  const Heading = props.headingLevel === 2 ? 'h2' : 'h3';
  const headingClass = props.headingLevel === 2 ? 'fr-h6 fr-mb-0' : 'fr-mb-0 text-xl font-semibold';

  return (
    <div>
      <div className="fr-mb-4v flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <Heading className={headingClass}>
            <FormattedMessage defaultMessage="Synthèse" />
          </Heading>
          {props.mention}
        </div>
        {props.action}
      </div>
      {props.children}
    </div>
  );
}

function SharedWithMention(props: { count: number }) {
  if (props.count === 0) return null;

  return (
    <p className="fr-text--xs fr-mb-0 flex items-center gap-1 text-(--text-mention-grey)">
      <span aria-hidden className="fr-icon-user-star-line fr-icon--sm [&::before]:[--icon-size:0.875rem]" />
      <FormattedMessage
        defaultMessage="Partagée à {count, plural, one {# membre} other {# membres}}"
        values={{ count: props.count }}
      />
    </p>
  );
}

function SyntheseText(props: {
  attachments: readonly { id: string; name: string; type: string }[];
  content: string;
  nominationFileId: string;
  sessionId: string;
}) {
  const text = useMemo(() => toPlainText(props.content), [props.content]);

  return (
    <div className="flex flex-col gap-3">
      {text ? (
        <ExpandableText className="leading-7 text-(--text-default-grey)" text={text} />
      ) : containsImage(props.content) ? (
        <p className="fr-mb-0 text-(--text-mention-grey)">
          <FormattedMessage defaultMessage="Des images sont présentes dans la synthèse" />
        </p>
      ) : (
        <p className="fr-mb-0 text-(--text-mention-grey)">
          <FormattedMessage defaultMessage="Aucune synthèse rédigée" />
        </p>
      )}

      {props.attachments.length > 0 && (
        <SyntheseAttachments
          attachments={props.attachments}
          nominationFileId={props.nominationFileId}
          sessionId={props.sessionId}
        />
      )}
    </div>
  );
}

function SyntheseAttachments(props: {
  attachments: readonly { id: string; name: string; type: string }[];
  nominationFileId: string;
  sessionId: string;
}) {
  const { isPending, open: openAttachment } = useOpenSyntheseAttachment();
  const { nominationFileId, sessionId } = props;
  const [expanded, setExpanded] = useState(false);
  const count = props.attachments.length;
  const panelId = `synthese-attachments-${nominationFileId}`;

  return (
    <div>
      <Button
        aria-controls={panelId}
        aria-expanded={expanded}
        className="px-0! [&::after]:ml-1!"
        iconId={expanded ? 'fr-icon-arrow-up-s-line' : 'fr-icon-arrow-down-s-line'}
        iconPosition="right"
        onClick={() => setExpanded((value) => !value)}
        priority="tertiary no outline"
        size="small"
      >
        <FormattedMessage
          defaultMessage="{count, plural, one {Voir la pièce jointe de la synthèse} other {Voir les # pièces jointes de la synthèse}}"
          values={{ count }}
        />
      </Button>
      {expanded && (
        <ul className="fr-raw-list fr-mt-1v flex flex-col items-start" id={panelId}>
          {props.attachments.map(({ id, name }) => (
            <li key={id}>
              <Button
                className="px-0! underline underline-offset-3 before:no-underline [&::before]:mr-1!"
                disabled={isPending}
                iconId="ri-file-text-line"
                onClick={() => openAttachment({ fileId: id, name, nominationFileId, sessionId })}
                priority="tertiary no outline"
                size="small"
              >
                {name}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
