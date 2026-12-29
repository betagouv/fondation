import { useIntl } from 'react-intl';

import { membreFullName } from '@/utils/user.utils';
import type { SessionNominationFile } from '@queries/nomination-sessions.queries';

import { propositionLabel, type MembrePropositions } from './rapporteurs-deportes';

function propositionNumber(file: SessionNominationFile): string {
  return file.content.numeroDeDossier === null
    ? propositionLabel(file)
    : `n° ${file.content.numeroDeDossier}`;
}

/** each membre with the numbers of the propositions concerned */
export function MembrePropositionsList(props: { membres: readonly MembrePropositions[] }) {
  const { formatList } = useIntl();

  return (
    <ul>
      {props.membres.map(({ files, membre }) => (
        <li key={membre.id}>{`${membreFullName(membre)} : ${formatList(files.map(propositionNumber))}`}</li>
      ))}
    </ul>
  );
}
