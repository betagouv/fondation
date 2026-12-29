import { FormattedMessage } from 'react-intl';

import { MemberPropositionsList } from './MemberPropositionsList';
import type { MemberPropositions } from './reporters-deportes';

/** the membres déportés on selected propositions, which they cannot be affected to */
export function AffectedMembresDeportesNotice(props: { members: readonly MemberPropositions[] }) {
  const count = props.members.length;

  return (
    <>
      <p>
        <FormattedMessage
          defaultMessage="{count, plural, one {Ce membre est déporté des propositions suivantes :} other {Ces membres sont déportés des propositions suivantes :}}"
          values={{ count }}
        />
      </p>
      <MemberPropositionsList members={props.members} />
      <p>
        <FormattedMessage
          defaultMessage="{count, plural, one {Retirez d'abord son déport.} other {Retirez d'abord leur déport.}}"
          values={{ count }}
        />
      </p>
    </>
  );
}
