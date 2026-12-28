import { useIsSgNavigation } from '@/features/auth/hooks/roles.hook';
import { ROUTE_PATHS } from '@/utils/route-path.utils';

/**
 * the secretariat edits the veille from its space, the members only read it from theirs. The detail of an application
 * holds personal data the API refuses them
 */
export function useVeilleDesPostesSpace() {
  const isSg = useIsSgNavigation();

  return isSg
    ? ({
        canEdit: true,
        canExport: true,
        magistratContext: 'sg',
        opensApplications: true,
        paths: ROUTE_PATHS.SG.CSM,
      } as const)
    : ({
        canEdit: false,
        canExport: false,
        magistratContext: 'membre',
        opensApplications: false,
        paths: ROUTE_PATHS.TRANSPARENCES.CSM,
      } as const);
}
