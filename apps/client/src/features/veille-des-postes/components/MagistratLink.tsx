import type { MouseEvent } from 'react';
import { FormattedMessage } from 'react-intl';
import { Link } from 'react-router';

import { useVeilleDesPostesSpace } from '../hooks/useVeilleDesPostesSpace';
import { getMagistratDetailsPath } from '@/utils/route-path.utils';
import type { CommentPreview } from '@queries/veille-des-postes.queries';

import { PositionCommentPreview } from './PositionCommentPreview';

export function MagistratLink(props: {
  commentPreview: CommentPreview | null;
  /** LOLFI keeps them as holder of a vacant position until it names a new one */
  isFormerHolder?: boolean;
  magistrat: { id: string; name: string };
  onClick: (event: MouseEvent, magistratId: string) => void;
  onCommentOpened: () => void;
}) {
  const { id, name } = props.magistrat;
  const { magistratContext } = useVeilleDesPostesSpace();

  // the link sits in a block of its own: as a flex item it would draw the DSFR underline under its last line
  // only. Divs because the tooltip adds one next to its icon
  return (
    <div className="flex flex-col items-start">
      <div className="leading-6">
        <Link
          className="fr-link fr-link--sm fr-icon-account-circle-fill fr-link--icon-left box-decoration-clone"
          onClick={(event) => props.onClick(event, id)}
          to={getMagistratDetailsPath({ context: magistratContext, magistratId: id })}
        >
          {name}
        </Link>
        <PositionCommentPreview
          className="fr-ml-1v"
          commentPreview={props.commentPreview}
          onOpen={props.onCommentOpened}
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
