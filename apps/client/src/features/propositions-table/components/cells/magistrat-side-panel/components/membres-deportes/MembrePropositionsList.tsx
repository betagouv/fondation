import { useIntl } from 'react-intl';

import { membreFullName } from '@/utils/user.utils';
import type { SessionProposition } from '@queries/nomination-sessions.queries';

import { propositionLabel, type MembrePropositions } from './rapporteurs-deportes';

function propositionNumber(proposition: SessionProposition): string {
  return proposition.content.numeroDeProposition === null
    ? propositionLabel(proposition)
    : `n° ${proposition.content.numeroDeProposition}`;
}

/** each membre with the numbers of the propositions concerned */
export function MembrePropositionsList(props: { membres: readonly MembrePropositions[] }) {
  const { formatList } = useIntl();

  return (
    <ul>
      {props.membres.map(({ membre, propositions }) => (
        <li
          key={membre.id}
        >{`${membreFullName(membre)} : ${formatList(propositions.map(propositionNumber))}`}</li>
      ))}
    </ul>
  );
}
