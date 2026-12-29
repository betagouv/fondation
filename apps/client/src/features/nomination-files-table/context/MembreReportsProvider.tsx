import { useMemo, type PropsWithChildren } from 'react';

import { useUser } from '@queries/auth.queries';
import { useListMembreSessionReports } from '@queries/membres.queries';

import { useNominationFilesTable } from './files-table.context';
import { MembreReports } from './membre-reports';
import { MembreReportsContext } from './membre-reports.context';

export function MembreReportsProvider(props: PropsWithChildren) {
  const { sessionId } = useNominationFilesTable();
  const { user } = useUser();
  const { data } = useListMembreSessionReports({ sessionId, userId: user?.id });

  const model = useMemo(() => MembreReports.fromReports(data?.items ?? []), [data]);

  return <MembreReportsContext value={model}>{props.children}</MembreReportsContext>;
}
