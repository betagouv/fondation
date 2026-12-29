import { FormattedMessage } from 'react-intl';
import { useParams } from 'react-router';

import { DetailsMembre } from '@/features/membres/components/DetailsMembre';
import { MembreNotFound } from '@/features/membres/components/MembreNotFound';
import { isNotFound } from '@/utils/http-exception';
import { useDetailedMembre } from '@queries/membres.queries';

export function DetailsMembrePage() {
  const { userId } = useParams();
  const { data: membre, error, isLoading } = useDetailedMembre({ userId });

  if (isLoading) {
    return (
      <div className="fr-container fr-py-8v">
        <p>
          <FormattedMessage defaultMessage="Chargement..." />
        </p>
      </div>
    );
  }

  // a failed reload keeps the data loaded before: the page stays rather than the error page
  if (error && !isNotFound(error) && !membre) throw error;
  if (!membre) return <MembreNotFound />;

  return <DetailsMembre membre={membre} />;
}
