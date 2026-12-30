import { useIntl } from 'react-intl';
import { Navigate, useOutletContext, useParams } from 'react-router';

import { CourDeCassationViviersBanner } from '@/features/veille-des-postes/components/CourDeCassationViviersBanner';
import { MagistratsCourDeCassationTable } from '@/features/veille-des-postes/components/MagistratsCourDeCassationTable';
import { useVeilleDesPostesSpace } from '@/features/veille-des-postes/hooks/useVeilleDesPostesSpace';
import { AttachedLinkTab, AttachedLinkTabs } from '@/shared/ui/link-tabs';
import { areAppelsACandidaturesReleased } from '@/utils/release.utils';

import {
  courDeCassationFonctionOf,
  courDeCassationFonctionPath,
  courDeCassationPosteProfileVivierPath,
  courDeCassationVivierPath,
  FIRST_COUR_DE_CASSATION_FONCTION,
} from './cour-de-cassation-fonction-paths';
import type { VeilleDesPostesOutletContext } from './veille-des-postes-outlet-context.type';

export function CourDeCassationTab() {
  const { formatMessage } = useIntl();
  const { filtersSlot, onSidePanelToggle, titleSlot } = useOutletContext<VeilleDesPostesOutletContext>();
  const { paths } = useVeilleDesPostesSpace();
  const fonction = courDeCassationFonctionOf(useParams().fonction);

  if (!fonction)
    return <Navigate replace to={courDeCassationFonctionPath(FIRST_COUR_DE_CASSATION_FONCTION, paths)} />;

  return (
    <MagistratsCourDeCassationTable
      filtersSlot={filtersSlot}
      fonction={fonction}
      fonctionHeader={(fonctions) => {
        const viviers = areAppelsACandidaturesReleased()
          ? fonctions.find(({ id }) => id === fonction)?.viviers
          : undefined;
        return (
          <AttachedLinkTabs
            ariaLabel={formatMessage({ defaultMessage: 'Postes de la Cour de cassation' })}
            banner={
              viviers && (
                <CourDeCassationViviersBanner
                  posteProfileVivierPathOf={(posteProfileId) =>
                    courDeCassationPosteProfileVivierPath(fonction, posteProfileId, paths)
                  }
                  vivierPathOf={(chamber) => courDeCassationVivierPath(fonction, chamber, paths)}
                  viviers={viviers}
                />
              )
            }
          >
            {fonctions.map(({ count, id, label }) => (
              <AttachedLinkTab
                count={count}
                keepsQuery
                key={id}
                label={label}
                to={courDeCassationFonctionPath(id, paths)}
              />
            ))}
          </AttachedLinkTabs>
        );
      }}
      onSidePanelToggle={onSidePanelToggle}
      titleSlot={titleSlot}
    />
  );
}
