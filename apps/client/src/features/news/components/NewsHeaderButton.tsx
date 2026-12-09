import Button from '@codegouvfr/react-dsfr/Button';
import { FormattedMessage } from 'react-intl';

import { useNewsPanel } from '../context/news-panel.context';
import { useUser } from '@queries/auth.queries';

import { NEWS_SIDE_PANEL_ID } from './NewsSidePanel';

export function NewsHeaderButton() {
  const { user } = useUser();
  const { open } = useNewsPanel();

  if (!user) return null;

  return (
    <Button
      className="fr-mb-0 self-center"
      iconId="fr-icon-megaphone-line"
      nativeButtonProps={{ 'aria-controls': NEWS_SIDE_PANEL_ID }}
      onClick={open}
    >
      {/* the header holds on one line under 1440px only with an icon, the label stays read and shown in the mobile menu */}
      <span className="max-[1440px]:in-[.fr-header\_\_tools-links]:sr-only">
        <FormattedMessage defaultMessage="Nouveautés" />
      </span>
    </Button>
  );
}
