import { useIntl } from 'react-intl';

import { useBreadcrumbRoot } from '@/shared/hooks/useBreadcrumbRoot';
import { MEMBER_CSM_HOME_PATH } from '@/utils/route-path.utils';

import { useVeilleDesPostesSpace } from './useVeilleDesPostesSpace';

/** the root of a member stops at their home: they came from its CSM tab */
export function useVeilleDesPostesBreadcrumbRoot(): { label: string; to: string }[] {
  const { formatMessage } = useIntl();
  const { canEdit } = useVeilleDesPostesSpace();
  const root = useBreadcrumbRoot();

  return canEdit
    ? root
    : [...root, { label: formatMessage({ defaultMessage: 'CSM' }), to: MEMBER_CSM_HOME_PATH }];
}
