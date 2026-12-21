import { FormattedMessage } from 'react-intl';

import { useVeilleDesPostesSpace } from '../hooks/useVeilleDesPostesSpace';
import { CommentPreviewIcon } from '@/shared/components/comment-preview-icon';
import type { CommentPreview } from '@queries/veille-des-postes.queries';

import { POSITION_VACANCY_SIDE_PANEL_ID } from './PositionVacancySidePanel';

/** a cut comment reads whole in the side panel: the secretariat opens it with the pencil of the status and a member with this link */
export function PositionCommentPreview(props: {
  className?: string;
  commentPreview: CommentPreview | null;
  onOpen: () => void;
  openLabel: string;
}) {
  const { canEdit } = useVeilleDesPostesSpace();

  if (props.commentPreview === null) return null;

  return (
    <>
      <CommentPreviewIcon className={props.className} commentPreview={props.commentPreview.text} unclamped />
      {!canEdit && props.commentPreview.isCut && (
        <div>
          <button
            aria-controls={POSITION_VACANCY_SIDE_PANEL_ID}
            aria-haspopup="dialog"
            aria-label={props.openLabel}
            className="fr-link fr-link--sm"
            onClick={props.onOpen}
            type="button"
          >
            <FormattedMessage defaultMessage="Lire le commentaire" />
          </button>
        </div>
      )}
    </>
  );
}
