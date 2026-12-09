import Badge from '@codegouvfr/react-dsfr/Badge';
import Button from '@codegouvfr/react-dsfr/Button';
import { FormattedMessage, useIntl } from 'react-intl';

import { useNewsPanel } from '../context/news-panel.context';
import { QUICK_ACCESS_LABEL_CLASS_NAME } from '@/layout/header/quick-access';
import { useUser } from '@queries/auth.queries';

import { NEWS_SIDE_PANEL_ID } from './NewsSidePanel';

export function NewsHeaderButton() {
  const { user } = useUser();
  const { open } = useNewsPanel();
  const { formatMessage } = useIntl();

  if (!user) return null;

  const label = formatMessage({ defaultMessage: 'Nouveautés' });

  return (
    <Button
      className="fr-mb-0 self-center"
      iconId="fr-icon-megaphone-line"
      nativeButtonProps={{ 'aria-controls': NEWS_SIDE_PANEL_ID }}
      onClick={open}
      title={label}
    >
      <span className={QUICK_ACCESS_LABEL_CLASS_NAME}>{label}</span>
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
