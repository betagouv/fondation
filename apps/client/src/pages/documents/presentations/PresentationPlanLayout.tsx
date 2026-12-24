import { Outlet, useParams } from 'react-router';

import { PresentationPlanNotFound } from '@/features/documents/components/presentations/PresentationPlanNotFound';
import { usePresentationPlan } from '@/features/documents/context/presentation-plan.context';
import { isNotFound } from '@/utils/http-exception';
import { useJusticePresentationPlanMetadataQuery } from '@queries/ordre-du-jour.queries';

// a notice spans the ordres du jour of several sessions: its address carries none, so only the notice is checked
export function PresentationPlanLayout() {
  const { planId } = useParams();
  const { state } = usePresentationPlan();

  // read from the first render, alongside the provider: an observer mounted once the query failed would
  // refetch it (retryOnMount) and see it loading again rather than failed
  const plan = useJusticePresentationPlanMetadataQuery({ presentationPlanId: planId });

  // a failed reload keeps the data loaded before: the page stays rather than the error page
  if (plan.error && !isNotFound(plan.error) && !plan.data) throw plan.error;
  if (isNotFound(plan.error)) return <PresentationPlanNotFound />;

  // the provider copies the notice into its state one render after loading it: its forms start from it
  if (!state.formation) return null;

  return <Outlet />;
}
