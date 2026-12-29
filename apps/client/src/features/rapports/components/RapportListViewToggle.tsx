import { useQueryState } from 'nuqs';
import { FormattedMessage } from 'react-intl';

import { useMyFilesFilter } from '@/features/rapports/hooks/useMyFilesFilter';
import { ToggleSwitch } from '@/shared/ui/toggle-switch';
import { SIDE_PANEL_DOSSIER_PARAM } from '@/utils/route-path.utils';
import { useUser } from '@queries/auth.queries';

export function RapportListViewToggle() {
  const { user } = useUser();
  const [isMine, setIsMine] = useMyFilesFilter(user?.id);
  const [, setOpenedDossier] = useQueryState(SIDE_PANEL_DOSSIER_PARAM);

  return (
    <ToggleSwitch
      checked={isMine}
      className="nowrap"
      classes={{ label: 'flex-nowrap grow whitespace-nowrap before:mr-3!' }}
      label={<FormattedMessage defaultMessage="Afficher uniquement mes dossiers" />}
      labelPosition="right"
      onChange={(checked) => {
        setIsMine(checked);
        setOpenedDossier(null);
      }}
      showCheckedHint={false}
    />
  );
}
