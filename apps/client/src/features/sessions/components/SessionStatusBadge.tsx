import { colors } from '@codegouvfr/react-dsfr';
import Badge from '@codegouvfr/react-dsfr/Badge';

const restitueBgColor = colors.decisions.artwork.background.purpleGlycine.default;
const restitueTextColor = colors.decisions.text.actionHigh.purpleGlycine.default;

// the sessions list knows READY, the tables across sessions ONGOING and ARCHIVED; both know TO_VALIDATE
export function SessionStatusBadge(props: {
  status: 'ARCHIVED' | 'ONGOING' | 'READY' | 'RESTITUE' | 'TO_VALIDATE';
}) {
  switch (props.status) {
    case 'TO_VALIDATE':
      return (
        <Badge small severity="new">
          NOUVEAU
        </Badge>
      );
    case 'RESTITUE':
      return (
        <Badge noIcon as="span" small style={{ color: restitueTextColor, background: restitueBgColor }}>
          RESTITUÉE
        </Badge>
      );
    case 'ARCHIVED':
      return (
        <Badge noIcon as="span" small>
          ARCHIVÉE
        </Badge>
      );
    default:
      return (
        <Badge small severity="info" noIcon>
          EN COURS
        </Badge>
      );
  }
}
