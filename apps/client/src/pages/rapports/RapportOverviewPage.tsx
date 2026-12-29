import { useParams } from 'react-router';

import RapportOverview from '@/features/rapports/components/RapportOverview';
import { useScrollToTop } from '@/shared/hooks/useScrollToTop';

export function RapportOverviewPage() {
  const { id } = useParams() as { id: string };

  useScrollToTop(id);

  // without the key a cached rapport keeps the previous editor content
  return <RapportOverview id={id} key={id} />;
}
export default RapportOverviewPage;
