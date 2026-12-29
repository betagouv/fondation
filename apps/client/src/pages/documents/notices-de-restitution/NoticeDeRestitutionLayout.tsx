import { Outlet, useParams } from 'react-router';

import { NoticeDeRestitutionNotFound } from '@/features/documents/components/notices-de-restitution/NoticeDeRestitutionNotFound';
import { useNoticeDeRestitution } from '@/features/documents/context/notice-de-restitution.context';
import { isNotFound } from '@/utils/http-exception';
import { useNoticeDeRestitutionMetadataQuery } from '@queries/ordre-du-jour.queries';

// a notice spans the ordres du jour of several sessions: its address carries none, so only the notice is checked
export function NoticeDeRestitutionLayout() {
  const { noticeDeRestitutionId } = useParams();
  const { state } = useNoticeDeRestitution();

  // read from the first render, alongside the provider: an observer mounted once the query failed would
  // refetch it (retryOnMount) and see it loading again rather than failed
  const noticeDeRestitution = useNoticeDeRestitutionMetadataQuery({
    noticeDeRestitutionId: noticeDeRestitutionId,
  });

  // a failed reload keeps the data loaded before: the page stays rather than the error page
  if (noticeDeRestitution.error && !isNotFound(noticeDeRestitution.error) && !noticeDeRestitution.data)
    throw noticeDeRestitution.error;
  if (isNotFound(noticeDeRestitution.error)) return <NoticeDeRestitutionNotFound />;

  // the provider copies the notice into its state one render after loading it: its forms start from it
  if (!state.formation) return null;

  return <Outlet />;
}
