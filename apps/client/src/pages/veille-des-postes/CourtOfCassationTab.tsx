import { useIntl } from 'react-intl';
import { Navigate, useOutletContext, useParams } from 'react-router';

import { CourtOfCassationHoldersTable } from '@/features/veille-des-postes/components/CourtOfCassationHoldersTable';
import { CourtOfCassationPoolBanner } from '@/features/veille-des-postes/components/CourtOfCassationPoolBanner';
import { AttachedLinkTab, AttachedLinkTabs } from '@/shared/ui/link-tabs';
import { areCallsForApplicationsReleased } from '@/utils/release.utils';

import {
  courtOfCassationPoolPath,
  courtOfCassationPositionOf,
  courtOfCassationPositionPath,
  FIRST_COURT_OF_CASSATION_POSITION,
} from './court-of-cassation-position-paths';
import type { VeilleDesPostesOutletContext } from './veille-des-postes-outlet-context.type';

export function CourtOfCassationTab() {
  const { formatMessage } = useIntl();
  const { filtersSlot, onSidePanelToggle, titleSlot } = useOutletContext<VeilleDesPostesOutletContext>();
  const position = courtOfCassationPositionOf(useParams().position);

  if (!position)
    return <Navigate replace to={courtOfCassationPositionPath(FIRST_COURT_OF_CASSATION_POSITION)} />;

  return (
    <CourtOfCassationHoldersTable
      filtersSlot={filtersSlot}
      onSidePanelToggle={onSidePanelToggle}
      position={position}
      positionHeader={(positions) => {
        const applicationCount = areCallsForApplicationsReleased()
          ? positions.find(({ id }) => id === position)?.applicationCount
          : undefined;
        return (
          <AttachedLinkTabs
            ariaLabel={formatMessage({ defaultMessage: 'Postes de la Cour de cassation' })}
            banner={
              applicationCount === undefined ? undefined : (
                <CourtOfCassationPoolBanner
                  applicationCount={applicationCount}
                  poolPath={courtOfCassationPoolPath(position)}
                />
              )
            }
          >
            {positions.map(({ count, id, label }) => (
              <AttachedLinkTab
                count={count}
                keepsQuery
                key={id}
                label={label}
                to={courtOfCassationPositionPath(id)}
              />
            ))}
          </AttachedLinkTabs>
        );
      }}
      titleSlot={titleSlot}
    />
  );
}
