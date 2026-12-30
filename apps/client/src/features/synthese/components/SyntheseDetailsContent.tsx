import { DetailsPageLayout } from '@/shared/ui/details';

import { SyntheseAlerts } from './SyntheseAlerts';
import { SyntheseAttachmentsCard } from './SyntheseAttachmentsCard';
import { SyntheseContentCard } from './SyntheseContentCard';
import { SyntheseDetailsHeader } from './SyntheseDetailsHeader';
import { SyntheseIdentityCard } from './SyntheseIdentityCard';
import { SyntheseObservationsCard } from './SyntheseObservationsCard';

export function SyntheseDetailsContent() {
  return (
    <DetailsPageLayout
      alerts={<SyntheseAlerts />}
      background="blueFrance"
      header={<SyntheseDetailsHeader />}
      identity={
        <>
          <SyntheseIdentityCard />
          <SyntheseObservationsCard />
        </>
      }
      wideIdentity
    >
      <SyntheseContentCard />
      <SyntheseAttachmentsCard />
    </DetailsPageLayout>
  );
}
