import Badge from '@codegouvfr/react-dsfr/Badge';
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
      <FormattedMessage defaultMessage="Nouveautés" />
      {user.hasUnreadNews && (
        <>
          {' '}
          <Badge as="span" className="fr-ml-1v before:m-0! before:content-['']" severity="new" small>
            {/* the badge sets its text in capitals, which Chromium carries into the name */}
            <span className="fr-sr-only normal-case">
              <FormattedMessage defaultMessage="non lues" />
            </span>
          </Badge>
        </>
      )}
    </Button>
  );
}
