import { excludedJuridictionConflictsOf } from '@/features/nomination-files-table/context/membre-excluded-juridictions';
import { useRapporteurWarnings } from '@/features/nomination-files-table/context/rapporteur-warnings';
import { useExcludedJuridictionTitles } from '@/features/nomination-files-table/hooks/useExcludedJuridictionTitles';
import { RapporteurTagList } from '@/shared/components/rapporteur-tag';
import type { SessionNominationFile } from '@queries/nomination-sessions.queries';

export function RapporteursCell(props: { dossier: SessionNominationFile }) {
  const conflicts = excludedJuridictionConflictsOf(
    props.dossier,
    props.dossier.rapporteurs.map(({ id }) => id),
  );
  const excludedTitleByRapporteurId = useRapporteurWarnings(
    props.dossier,
    useExcludedJuridictionTitles(conflicts),
  );

  const rapporteurs = props.dossier.rapporteurs.map((rapporteur) => ({
    ...rapporteur,
    excludedTitle: excludedTitleByRapporteurId.get(rapporteur.id),
  }));

  if (props.dossier.rapporteurs.length === 0) return '-';

  return (
    <div className="flex items-center">
      <RapporteurTagList rapporteurs={rapporteurs} />
    </div>
  );
}
