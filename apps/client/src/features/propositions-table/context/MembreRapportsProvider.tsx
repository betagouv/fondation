import { useMemo, type PropsWithChildren } from 'react';

import { useUser } from '@queries/auth.queries';
import { useListMembreSessionRapports } from '@queries/membres.queries';

import { MembreRapports } from './membre-rapports';
import { MembreRapportsContext } from './membre-rapports.context';
import { usePropositionsTable } from './propositions-table.context';

export function MembreRapportsProvider(props: PropsWithChildren) {
  const { sessionId } = usePropositionsTable();
  const { user } = useUser();
  const { data } = useListMembreSessionRapports({ sessionId, userId: user?.id });

  const model = useMemo(() => MembreRapports.fromRapports(data?.items ?? []), [data]);

  return <MembreRapportsContext value={model}>{props.children}</MembreRapportsContext>;
}
