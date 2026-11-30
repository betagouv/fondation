import { useOutletContext } from 'react-router';

import { FollowedUpObservationsTable } from '@/features/observations/components/FollowedUpObservationsTable';
import type { FormationEnum } from '@/shared/enums/formation.enum';

import type { FollowedUpObservationsOutletContext } from './followed-up-observations-outlet-context.type';

function FollowedUpObservationsTab(props: { formation: FormationEnum }) {
  const { exportSlot, filtersSlot, titleSlot } = useOutletContext<FollowedUpObservationsOutletContext>();

  return (
    <FollowedUpObservationsTable
      exportSlot={exportSlot}
      filtersSlot={filtersSlot}
      formation={props.formation}
      titleSlot={titleSlot}
    />
  );
}

export function SiegeFollowedUpObservationsTab() {
  return <FollowedUpObservationsTab formation="SIEGE" />;
}

export function ParquetFollowedUpObservationsTab() {
  return <FollowedUpObservationsTab formation="PARQUET" />;
}
