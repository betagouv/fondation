import { Outlet } from 'react-router';

import { NoticeDeRestitutionProvider } from '@/features/documents/context/NoticeDeRestitutionProvider';

export function NoticesDeRestitutionLayout() {
  return (
    <NoticeDeRestitutionProvider>
      <Outlet />
    </NoticeDeRestitutionProvider>
  );
}
