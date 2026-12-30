import { FormattedMessage } from 'react-intl';
import { useParams } from 'react-router';

import { SyntheseDetailsContent } from '@/features/synthese/components/SyntheseDetailsContent';
import { SyntheseNotFound } from '@/features/synthese/components/SyntheseNotFound';
import { SyntheseContext } from '@/features/synthese/context/SyntheseContext';
import { ArchiveBannerPortal } from '@/shared/components/banners';
import { useSyntheseQuery } from '@queries/synthese.queries';

function SynthesePageInner() {
  const params = useParams<{ fileId: string; sessionId: string }>();
  const sessionId = params.sessionId!;
  const nominationFileId = params.fileId!;

  const { data, isFetched, isLoading } = useSyntheseQuery({
    nominationFileId: nominationFileId!,
    sessionId: sessionId!,
  });

  if (isLoading) {
    return (
      <div className="fr-container fr-py-6v">
        <p>
          <FormattedMessage defaultMessage="Chargement..." />
        </p>
      </div>
    );
  }

  const notFound = isFetched && !data;

  return (
    <SyntheseContext
      value={{
        canWriteSynthese: !!data?.synthese.canWrite,
        nominationFileId,
        sessionId,
        synthese: data ?? null,
      }}
    >
      <ArchiveBannerPortal isArchived={data?.isArchived}>
        {notFound ? <SyntheseNotFound /> : <SyntheseDetailsContent />}
      </ArchiveBannerPortal>
    </SyntheseContext>
  );
}

export function SynthesePage() {
  const { fileId: nominationFileId } = useParams();
  return <SynthesePageInner key={nominationFileId} />;
}
