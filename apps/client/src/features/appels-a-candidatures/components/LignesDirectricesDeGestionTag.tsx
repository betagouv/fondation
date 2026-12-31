import Tag from '@codegouvfr/react-dsfr/Tag';
import { FormattedMessage } from 'react-intl';

import { Tooltip } from '@/shared/ui/tooltip';

export function LignesDirectricesDeGestionTag(props: {
  onToggle: () => void;
  pressed: boolean;
  target: string;
}) {
  return (
    <Tooltip label={<FormattedMessage defaultMessage="Sur la durée d'affectation du poste actuel" />}>
      <Tag
        nativeButtonProps={{
          onClick: props.onToggle,
          type: 'button',
        }}
        pressed={props.pressed}
        small
      >
        <FormattedMessage defaultMessage="Adapter les lignes directrices de gestion" />{' '}
        <span className="fr-sr-only">
          <FormattedMessage
            defaultMessage="sur la durée d'affectation du poste actuel pour {target}"
            values={{ target: props.target }}
          />
        </span>
      </Tag>
    </Tooltip>
  );
}
