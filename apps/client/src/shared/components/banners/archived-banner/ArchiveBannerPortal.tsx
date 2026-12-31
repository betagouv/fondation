import { useEffect, type PropsWithChildren } from 'react';

import { useArchivedSession } from '@/shared/context/archived-session';

export function ArchiveBannerPortal(props: PropsWithChildren<{ isArchived: boolean | undefined | null }>) {
  const { isArchived } = props;
  const { setIsArchived } = useArchivedSession();

  useEffect(() => {
    setIsArchived(Boolean(isArchived));
    return () => {
      setIsArchived(false);
    };
  }, [isArchived, setIsArchived]);

  return props.children;
}
