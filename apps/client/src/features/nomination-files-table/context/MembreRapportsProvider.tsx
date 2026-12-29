import { useMemo, type PropsWithChildren } from 'react';

import { useUser } from '@queries/auth.queries';
import { useListMembreSessionRapports } from '@queries/membres.queries';

import { useNominationFilesTable } from './files-table.context';
import { MembreRapports } from './membre-rapports';
import { MembreRapportsContext } from './membre-rapports.context';

export function MembreRapportsProvider(props: PropsWithChildren) {
  const { sessionId } = useNominationFilesTable();
  const { user } = useUser();
  const { data } = useListMembreSessionRapports({ sessionId, userId: user?.id });

  const model = useMemo(() => MembreRapports.fromRapports(data?.items ?? []), [data]);

  return <MembreRapportsContext value={model}>{props.children}</MembreRapportsContext>;
}
