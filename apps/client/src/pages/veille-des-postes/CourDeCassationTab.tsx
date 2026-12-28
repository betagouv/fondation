import { useIntl } from 'react-intl';
import { Navigate, useOutletContext, useParams } from 'react-router';

import { CourDeCassationHoldersTable } from '@/features/veille-des-postes/components/CourDeCassationHoldersTable';
import { CourDeCassationViviersBanner } from '@/features/veille-des-postes/components/CourDeCassationViviersBanner';
import { useVeilleDesPostesSpace } from '@/features/veille-des-postes/hooks/useVeilleDesPostesSpace';
import { AttachedLinkTab, AttachedLinkTabs } from '@/shared/ui/link-tabs';
import { areCallsForApplicationsReleased } from '@/utils/release.utils';

import {
  courDeCassationPositionOf,
  courDeCassationPositionPath,
  courDeCassationProfiledPostVivierPath,
  courDeCassationVivierPath,
  FIRST_COUR_DE_CASSATION_POSITION,
} from './cour-de-cassation-position-paths';
import type { VeilleDesPostesOutletContext } from './veille-des-postes-outlet-context.type';

export function CourDeCassationTab() {
  const { formatMessage } = useIntl();
  const { filtersSlot, onSidePanelToggle, titleSlot } = useOutletContext<VeilleDesPostesOutletContext>();
  const { paths } = useVeilleDesPostesSpace();
  const position = courDeCassationPositionOf(useParams().position);

  if (!position)
    return <Navigate replace to={courDeCassationPositionPath(FIRST_COUR_DE_CASSATION_POSITION, paths)} />;

  return (
    <CourDeCassationHoldersTable
      filtersSlot={filtersSlot}
      onSidePanelToggle={onSidePanelToggle}
      position={position}
      positionHeader={(positions) => {
        const viviers = areCallsForApplicationsReleased()
          ? positions.find(({ id }) => id === position)?.viviers
          : undefined;
        return (
          <AttachedLinkTabs
            ariaLabel={formatMessage({ defaultMessage: 'Postes de la Cour de cassation' })}
            banner={
              viviers && (
                <CourDeCassationViviersBanner
                  profiledPostVivierPathOf={(profiledPostId) =>
                    courDeCassationProfiledPostVivierPath(position, profiledPostId, paths)
                  }
                  vivierPathOf={(chamber) => courDeCassationVivierPath(position, chamber, paths)}
                  viviers={viviers}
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
                to={courDeCassationPositionPath(id, paths)}
              />
            ))}
          </AttachedLinkTabs>
        );
      }}
      titleSlot={titleSlot}
    />
  );
}
