import { FormattedMessage } from 'react-intl';

import { MemberPropositionsList } from './MemberPropositionsList';
import type { MemberPropositions } from './reporters-deportes';

/** the members who excluded the proposed magistrat of selected propositions, which they cannot be affected to */
export function AffectedExcludingMembersNotice(props: { members: readonly MemberPropositions[] }) {
  return (
    <>
      <p>
        <FormattedMessage
          defaultMessage="{count, plural, one {Le magistrat proposé est exclu pour ce membre, qui ne peut pas être affecté aux propositions suivantes :} other {Le magistrat proposé est exclu pour ces membres, qui ne peuvent pas être affectés aux propositions suivantes :}}"
          values={{ count: props.members.length }}
        />
      </p>
      <MemberPropositionsList members={props.members} />
    </>
  );
}
