import Button from '@codegouvfr/react-dsfr/Button';
import { FormattedMessage } from 'react-intl';

import { useNewsPanel } from '../context/news-panel.context';
import { QUICK_ACCESS_LABEL_CLASS_NAME } from '@/layout/header/quick-access';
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
      <span className={QUICK_ACCESS_LABEL_CLASS_NAME}>
        <FormattedMessage defaultMessage="Nouveautés" />
      </span>
    </Button>
  );
}
