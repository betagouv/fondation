import { FormattedMessage } from 'react-intl';

import { MembrePropositionsList } from './MembrePropositionsList';
import type { MembrePropositions } from './rapporteurs-deportes';

/** the membres who report selected propositions, on which they cannot take a déport */
export function RapporteursDeportesNotice(props: { rapporteurs: readonly MembrePropositions[] }) {
  const count = props.rapporteurs.length;

  return (
    <>
      <p>
        <FormattedMessage
          defaultMessage="{count, plural, one {Ce membre est rapporteur des propositions suivantes :} other {Ces membres sont rapporteurs des propositions suivantes :}}"
          values={{ count }}
        />
      </p>
      <MembrePropositionsList membres={props.rapporteurs} />
      <p>
        <FormattedMessage
          defaultMessage="{count, plural, one {Retirez-le d'abord de l'affectation, puis publiez-la s'il est rapporteur dans la version publiée.} other {Retirez-les d'abord de l'affectation, puis publiez-la s'ils sont rapporteurs dans la version publiée.}}"
          values={{ count }}
        />
      </p>
    </>
  );
}
