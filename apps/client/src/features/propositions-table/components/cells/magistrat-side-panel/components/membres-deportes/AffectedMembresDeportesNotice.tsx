import { FormattedMessage } from 'react-intl';

import { MembrePropositionsList } from './MembrePropositionsList';
import type { MembrePropositions } from './rapporteurs-deportes';

/** the membres déportés on selected propositions, which they cannot be affected to */
export function AffectedMembresDeportesNotice(props: { membres: readonly MembrePropositions[] }) {
  const count = props.membres.length;

  return (
    <>
      <p>
        <FormattedMessage
          defaultMessage="{count, plural, one {Ce membre est déporté des propositions suivantes :} other {Ces membres sont déportés des propositions suivantes :}}"
          values={{ count }}
        />
      </p>
      <MembrePropositionsList membres={props.membres} />
      <p>
        <FormattedMessage
          defaultMessage="{count, plural, one {Retirez d'abord son déport.} other {Retirez d'abord leur déport.}}"
          values={{ count }}
        />
      </p>
    </>
  );
}
