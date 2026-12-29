import { FormattedMessage } from 'react-intl';

import { MembrePropositionsList } from './MembrePropositionsList';
import type { MembrePropositions } from './rapporteurs-deportes';

/** the membres who excluded the proposed magistrat of selected propositions, which they cannot be affected to */
export function AffectedExcludingMembresNotice(props: { membres: readonly MembrePropositions[] }) {
  return (
    <>
      <p>
        <FormattedMessage
          defaultMessage="{count, plural, one {Le magistrat proposé est exclu pour ce membre, qui ne peut pas être affecté aux propositions suivantes :} other {Le magistrat proposé est exclu pour ces membres, qui ne peuvent pas être affectés aux propositions suivantes :}}"
          values={{ count: props.membres.length }}
        />
      </p>
      <MembrePropositionsList membres={props.membres} />
    </>
  );
}
