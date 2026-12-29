import { useMembreRapports } from '../../context/membre-rapports.context';
import { RapportStateTag } from '@/shared/components/rapport-state-tag';

export function MembreRapportStateCell(props: { nominationFileId: string }) {
  const membreRapports = useMembreRapports();
  const rapport = membreRapports.rapportFor(props.nominationFileId);

  if (!rapport) return <>-</>;

  return <RapportStateTag state={rapport.state} />;
}
