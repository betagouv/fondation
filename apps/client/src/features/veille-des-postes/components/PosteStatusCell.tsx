import Badge from '@codegouvfr/react-dsfr/Badge';

import { POSTE_STATUS_SEVERITIES } from '../constants/poste-status.constants';
import { useVeilleDesPostesSpace } from '../hooks/useVeilleDesPostesSpace';
import { IconButton } from '@/shared/ui/icon-button';
import { ACTION_ICONS } from '@/shared/ui/icons';
import { Tooltip } from '@/shared/ui/tooltip';
import type { DetailedPosteStatus, MagistratAlert, PosteStatus } from '@queries/veille-des-postes.queries';

import { VACANCE_POSTE_SIDE_PANEL_ID } from './VacancePosteSidePanel';

/** inline: a badge on two lines hugs each of them rather than keeping the width of the cell */
const WRAPPING_BADGE = 'inline box-decoration-clone whitespace-normal';

export function PosteStatusBadge(props: { status: { id: PosteStatus; label: string } }) {
  return (
    <Badge className={WRAPPING_BADGE} noIcon severity={POSTE_STATUS_SEVERITIES[props.status.id]} small>
      {props.status.label}
    </Badge>
  );
}

/** without color: the colors tell the status */
export function VacanceReasonBadge(props: { reason: { label: string } }) {
  return (
    <Badge as="span" className={WRAPPING_BADGE} small>
      {props.reason.label}
    </Badge>
  );
}

export function PosteStatusCell(props: {
  alerts: MagistratAlert[];
  editLabel: string;
  onOpen: () => void;
  status: DetailedPosteStatus;
}) {
  const { canEdit } = useVeilleDesPostesSpace();

  // the badge wraps between its words only: the pencil follows its last word and never sits alone on a line
  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-col items-start gap-1">
        <div className="text-xs leading-5 whitespace-nowrap">
          <PosteStatusBadge status={props.status} />
          {canEdit && (
            <IconButton
              aria-controls={VACANCE_POSTE_SIDE_PANEL_ID}
              aria-haspopup="dialog"
              // taller than the badge: the line keeps the height of the badge. The middle of the text sits
              // higher than the middle of the badge
              className="-my-1.5 ml-1 translate-y-1 align-middle"
              iconId={ACTION_ICONS.edit}
              label={props.editLabel}
              onClick={props.onOpen}
              small
            />
          )}
        </div>
        {props.status.reason && (
          <div className="text-xs leading-5">
            {props.status.hint ? (
              <Tooltip align="start" focusable label={props.status.hint}>
                <VacanceReasonBadge reason={props.status.reason} />
              </Tooltip>
            ) : (
              <VacanceReasonBadge reason={props.status.reason} />
            )}
          </div>
        )}
        {props.status.detail && (
          <span className="text-xs leading-5 text-(--text-default-grey)">{props.status.detail}</span>
        )}
      </div>
      {props.alerts.map((alert) => (
        <Tooltip align="start" focusable key={alert.id} label={alert.label}>
          <span className="text-xs leading-5 text-(--text-mention-grey)">{alert.shortLabel}</span>
        </Tooltip>
      ))}
    </div>
  );
}
