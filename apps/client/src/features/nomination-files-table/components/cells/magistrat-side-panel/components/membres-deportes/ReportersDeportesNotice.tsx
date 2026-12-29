import { FormattedMessage } from 'react-intl';

import { MemberPropositionsList } from './MemberPropositionsList';
import type { MemberPropositions } from './reporters-deportes';

/** the members who report selected propositions, on which they cannot take a déport */
export function ReportersDeportesNotice(props: { reporters: readonly MemberPropositions[] }) {
  const count = props.reporters.length;

  return (
    <>
      <p>
        <FormattedMessage
          defaultMessage="{count, plural, one {Ce membre est rapporteur des propositions suivantes :} other {Ces membres sont rapporteurs des propositions suivantes :}}"
          values={{ count }}
        />
      </p>
      <MemberPropositionsList members={props.reporters} />
      <p>
        <FormattedMessage
          defaultMessage="{count, plural, one {Retirez-le d'abord de l'affectation, puis publiez-la s'il est rapporteur dans la version publiée.} other {Retirez-les d'abord de l'affectation, puis publiez-la s'ils sont rapporteurs dans la version publiée.}}"
          values={{ count }}
        />
      </p>
    </>
  );
}
