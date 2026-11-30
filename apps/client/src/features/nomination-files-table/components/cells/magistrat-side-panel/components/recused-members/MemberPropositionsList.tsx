import { useIntl } from 'react-intl';

import { memberFullName } from '@/utils/user.utils';

import { propositionLabel, type MemberPropositions } from './recused-reporters';

function propositionNumber(file: MemberPropositions['files'][number]): string {
  return file.content.numeroDeDossier === null
    ? propositionLabel(file)
    : `n° ${file.content.numeroDeDossier}`;
}

/** each member with the numbers of the propositions concerned */
export function MemberPropositionsList(props: { members: readonly MemberPropositions[] }) {
  const { formatList } = useIntl();

  return (
    <ul>
      {props.members.map(({ files, member }) => (
        <li key={member.id}>{`${memberFullName(member)} : ${formatList(files.map(propositionNumber))}`}</li>
      ))}
    </ul>
  );
}
