import { FormattedMessage } from 'react-intl';
import { useParams } from 'react-router';

import { AppelACandidaturesDetailsContent } from '@/features/appels-a-candidatures/components/AppelACandidaturesDetailsContent';
import { AppelACandidaturesNotFound } from '@/features/appels-a-candidatures/components/AppelACandidaturesNotFound';
import { useScrollToTop } from '@/shared/hooks/useScrollToTop';
import { PageContentLayout } from '@/shared/ui/PageContentLayout';
import { isNotFound } from '@/utils/http-exception';
import { useAppelACandidaturesQuery } from '@queries/appels-a-candidatures.queries';

export function AppelACandidaturesDetailsPage() {
  const { appelId = '' } = useParams();
  const { data, error, isPending } = useAppelACandidaturesQuery(appelId);

  useScrollToTop(appelId);

  if (isPending) {
    return (
      <PageContentLayout>
        <p>
          <FormattedMessage defaultMessage="Chargement..." />
        </p>
      </PageContentLayout>
    );
  }

  // a failed reload keeps the data loaded before so the page stays rather than the error page
  if (error && !isNotFound(error) && !data) throw error;
  if (isNotFound(error) || !data) return <AppelACandidaturesNotFound />;

  return <AppelACandidaturesDetailsContent found={data} />;
}
