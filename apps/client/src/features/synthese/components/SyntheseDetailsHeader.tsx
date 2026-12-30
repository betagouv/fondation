import { FormattedMessage, useIntl } from 'react-intl';
import { type To } from 'react-router';

import { useIsSg } from '@/features/auth/hooks/roles.hook';
import { useSynthese } from '@/features/synthese/context/SyntheseContext';
import { DetailsLink } from '@/shared/components/details-link';
import { LolfiLink } from '@/shared/components/lolfi-link';
import { PriorityBadge } from '@/shared/components/priority-badge';
import { TitleNameIcons } from '@/shared/components/title-name-icons';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import { DetailsHeader } from '@/shared/ui/details';
import { getSessionPath, openedDossierSearch } from '@/utils/route-path.utils';
import { requiresElision } from '@/utils/string.utils';
import { useSessionBreadcrumbRoot } from '@/utils/transparences-breadcrumb.utils';
import { useDetailedNominationSessionQuery } from '@queries/nomination-sessions.queries';

import { SyntheseReaderSelector } from './SyntheseReaderSelector';

export function SyntheseDetailsHeader() {
  const { formatMessage } = useIntl();
  const isSg = useIsSg();
  const sessionRootOf = useSessionBreadcrumbRoot(isSg ? 'SG' : 'TRANSPARENCES');
  const { nominationFileId, sessionId, synthese } = useSynthese();
  const { data: session } = useDetailedNominationSessionQuery({ sessionId });

  const sessionPath = {
    pathname: getSessionPath({ context: isSg ? 'sg' : 'membre', sessionId }),
    search: openedDossierSearch(nominationFileId),
  };

  const segments: { label: string; to: To }[] = [
    ...sessionRootOf(session),
    ...(session ? [{ label: session.name, to: sessionPath }] : []),
  ];

  return (
    <DetailsHeader
      action={<SyntheseReaderSelector priority="secondary" rounded={false} />}
      backTo={sessionPath}
      backThroughHistory
      breadcrumb={
        <Breadcrumb
          ariaLabel={formatMessage(
            { defaultMessage: "Fil d'Ariane de la synthèse {elided, select, true {d’} other {de }}{name}" },
            { elided: requiresElision(synthese.name ?? ''), name: synthese.name },
          )}
          breadcrumb={{ currentPageLabel: formatMessage({ defaultMessage: 'Synthèse' }), segments }}
          className="fr-mt-0"
          id="synthese-breadcrumb"
        />
      }
      overline={<FormattedMessage defaultMessage="Synthèse" />}
      title={
        <TitleNameIcons name={synthese.name}>
          {synthese.priorities.length > 0 && (
            <span className="fr-ml-2v fr-mr-3v inline-flex items-center gap-2">
              {[...new Set(synthese.priorities)].sort().map((priority) => (
                <PriorityBadge key={priority} priority={priority} />
              ))}
            </span>
          )}
          <DetailsLink context={isSg ? 'sg' : 'membre'} magistratId={synthese.detectedMagistratId} small />
          <LolfiLink name={synthese.name} nominationFileId={nominationFileId} sessionId={sessionId} small />
        </TitleNameIcons>
      }
    />
  );
}
