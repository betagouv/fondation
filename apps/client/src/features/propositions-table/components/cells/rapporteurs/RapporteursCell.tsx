import { excludedJuridictionConflictsOf } from '@/features/propositions-table/context/membre-excluded-juridictions';
import { useRapporteurWarnings } from '@/features/propositions-table/context/rapporteur-warnings';
import { useExcludedJuridictionTitles } from '@/features/propositions-table/hooks/useExcludedJuridictionTitles';
import { RapporteurTagList } from '@/shared/components/rapporteur-tag';
import type { SessionProposition } from '@queries/nomination-sessions.queries';

export function RapporteursCell(props: { proposition: SessionProposition }) {
  const conflicts = excludedJuridictionConflictsOf(
    props.proposition,
    props.proposition.rapporteurs.map(({ id }) => id),
  );
  const excludedTitleByRapporteurId = useRapporteurWarnings(
    props.proposition,
    useExcludedJuridictionTitles(conflicts),
  );

  const rapporteurs = props.proposition.rapporteurs.map((rapporteur) => ({
    ...rapporteur,
    excludedTitle: excludedTitleByRapporteurId.get(rapporteur.id),
  }));

  if (props.proposition.rapporteurs.length === 0) return '-';

  return (
    <div className="flex items-center">
      <RapporteurTagList rapporteurs={rapporteurs} />
    </div>
  );
}
