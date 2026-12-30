import { useCallback, useMemo } from 'react';
import { useIntl } from 'react-intl';

import { useBreadcrumbRoot } from '@/shared/hooks/useBreadcrumbRoot';
import type { BreadcrumbVM } from '@/shared/ui/Breadcrumb';

import { getSessionPath, ROUTE_PATHS, SESSION_SPACES, type SessionSpace } from './route-path.utils';
import { assertNever } from './types.util';

export enum TransparencesCurrentPage {
  perGdsTransparencyRapports = 'per-gds-transparency-rapports',
  gdsRapport = 'gds-rapport',
}

type BreadcrumbSession = { isArchived: boolean; name: string };

type TransparencesCurrentPageType =
  | {
      name: typeof TransparencesCurrentPage.perGdsTransparencyRapports;
      session: BreadcrumbSession;
    }
  | {
      name: typeof TransparencesCurrentPage.gdsRapport;
      nominationFileName: string;
      session: BreadcrumbSession & { id: string };
    };

export function useMembreBreadcrumbRoot(): BreadcrumbVM['segments'] {
  const { formatMessage } = useIntl();
  return useMemo(
    () => [{ label: formatMessage({ defaultMessage: 'Accueil' }), to: ROUTE_PATHS.TRANSPARENCES.DASHBOARD }],
    [formatMessage],
  );
}

export function useSessionBreadcrumbRoot(
  space: SessionSpace,
): (session: { isArchived: boolean } | null | undefined) => BreadcrumbVM['segments'] {
  const { formatMessage } = useIntl();
  // the secretariat's sessions live in the GDS, even on a common page such as the synthèse, opened in a new tab
  const sgRoot = useBreadcrumbRoot('GDS');
  const membreRoot = useMembreBreadcrumbRoot();
  const root = space === 'SG' ? sgRoot : membreRoot;

  return useCallback(
    (session) =>
      session?.isArchived
        ? [
            ...root,
            {
              label: formatMessage({ defaultMessage: 'Sessions archivées' }),
              to: SESSION_SPACES[space].archivedSessions,
            },
          ]
        : root,
    [formatMessage, root, space],
  );
}

export function useTransparencesBreadCrumb(): (currentPage: TransparencesCurrentPageType) => BreadcrumbVM {
  const sessionRootOf = useSessionBreadcrumbRoot('TRANSPARENCES');

  return useCallback(
    (currentPage: TransparencesCurrentPageType): BreadcrumbVM => {
      switch (currentPage.name) {
        case TransparencesCurrentPage.perGdsTransparencyRapports:
          return { currentPageLabel: currentPage.session.name, segments: sessionRootOf(currentPage.session) };

        case TransparencesCurrentPage.gdsRapport:
          return {
            currentPageLabel: currentPage.nominationFileName,
            segments: [
              ...sessionRootOf(currentPage.session),
              {
                label: currentPage.session.name,
                to: getSessionPath({ context: 'membre', sessionId: currentPage.session.id }),
              },
            ],
          };

        default:
          return assertNever(currentPage);
      }
    },
    [sessionRootOf],
  );
}
