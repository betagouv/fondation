import clsx from 'clsx';
import type { MouseEvent } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link } from 'react-router';

import { useVeilleDesPostesSpace } from '../hooks/useVeilleDesPostesSpace';
import { getMagistratDetailsPath } from '@/utils/route-path.utils';
import type { CommentPreview } from '@queries/veille-des-postes.queries';

import { PositionCommentPreview } from './PositionCommentPreview';

export function MagistratLink(props: {
  commentPreview: CommentPreview | null;
  /** where one magistrat can have two rows: the vacancy they left on their former court and their new court */
  courtLabel?: string;
  /** the date of their declared vacancy is past, or it is kept since they left the head of their court */
  isFormerHolder?: boolean;
  magistrat: { id: string; name: string };
  onClick: (event: MouseEvent, rowId: string) => void;
  onCommentOpened: () => void;
  rowId: string;
}) {
  const { formatMessage } = useIntl();
  const { id, name } = props.magistrat;
  const { magistratContext } = useVeilleDesPostesSpace();

  // the link sits in a block of its own: as a flex item it would draw the DSFR underline under its last line
  // only. Divs because the tooltip adds one next to its icon
  return (
    <div className="flex flex-col items-start">
      <div className="leading-6">
        <Link
          className={clsx(
            'fr-link fr-link--sm fr-icon-account-circle-fill fr-link--icon-left box-decoration-clone',
            props.isFormerHolder && 'text-(--text-mention-grey)!',
          )}
          onClick={(event) => props.onClick(event, props.rowId)}
          to={getMagistratDetailsPath({ context: magistratContext, magistratId: id })}
        >
          {name}
        </Link>
        <PositionCommentPreview
          className="fr-ml-1v"
          commentPreview={props.commentPreview}
          onOpen={props.onCommentOpened}
          openLabel={
            props.courtLabel
              ? formatMessage(
                  { defaultMessage: 'Lire le commentaire du poste de {name}, {court}' },
                  { court: props.courtLabel, name },
                )
              : formatMessage({ defaultMessage: 'Lire le commentaire du poste de {name}' }, { name })
          }
        />
      </div>
      {props.isFormerHolder && (
        <span className="text-xs leading-5 text-(--text-mention-grey)">
          <FormattedMessage defaultMessage="N'occupe plus le poste" />
        </span>
      )}
    </div>
  );
}
