import { Outlet } from 'react-router';

import { PageContentLayout } from '@/shared/ui/PageContentLayout';

export function MembreContentLayout() {
  return (
    <PageContentLayout>
      <Outlet />
    </PageContentLayout>
  );
}
