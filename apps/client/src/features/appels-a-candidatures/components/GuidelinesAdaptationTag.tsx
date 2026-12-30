import Tag from '@codegouvfr/react-dsfr/Tag';
import { FormattedMessage } from 'react-intl';

import { Tooltip } from '@/shared/ui/tooltip';

/** pressed while the appel adapts the guidelines for a poste of the Cour de cassation (as for a juridiction of a specific appel) */
export function GuidelinesAdaptationTag(props: { onToggle: () => void; pressed: boolean; target: string }) {
  return (
    <Tooltip label={<FormattedMessage defaultMessage="Sur la durée d'affectation du poste actuel" />}>
      <Tag
        nativeButtonProps={{
          // a button in a form submits it by default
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
