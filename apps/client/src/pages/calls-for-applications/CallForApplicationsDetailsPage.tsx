import { FormattedMessage } from 'react-intl';
import { useParams } from 'react-router';

import { CallForApplicationsDetailsContent } from '@/features/calls-for-applications/components/CallForApplicationsDetailsContent';
import { CallForApplicationsNotFound } from '@/features/calls-for-applications/components/CallForApplicationsNotFound';
import { useScrollToTop } from '@/shared/hooks/useScrollToTop';
import { PageContentLayout } from '@/shared/ui/PageContentLayout';
import { isNotFound } from '@/utils/http-exception';
import { useCallForApplicationsQuery } from '@queries/calls-for-applications.queries';

export function CallForApplicationsDetailsPage() {
  const { callId = '' } = useParams();
  const { data, error, isPending } = useCallForApplicationsQuery(callId);

  useScrollToTop(callId);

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
  if (isNotFound(error) || !data) return <CallForApplicationsNotFound />;

  return <CallForApplicationsDetailsContent found={data} />;
}
