import { useIsSgNavigation } from '@/features/auth/hooks/roles.hook';
import { ROUTE_PATHS } from '@/utils/route-path.utils';

/**
 * the secretariat edits the veille des postes from its space, the membres only read it from theirs. The detail of a
 * candidature holds personal data the API refuses them
 */
export function useVeilleDesPostesSpace() {
  const isSg = useIsSgNavigation();

  return isSg
    ? ({
        canEdit: true,
        canExport: true,
        magistratContext: 'sg',
        opensCandidatures: true,
        paths: ROUTE_PATHS.SG.CSM,
      } as const)
    : ({
        canEdit: false,
        canExport: false,
        magistratContext: 'membre',
        opensCandidatures: false,
        paths: ROUTE_PATHS.TRANSPARENCES.CSM,
      } as const);
}
