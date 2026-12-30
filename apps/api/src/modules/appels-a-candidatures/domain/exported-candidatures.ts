import { type SortedCandidature, sortedCandidatures } from './listed-candidature';
import type { AppelPosteGroup } from './targeted-postes';

type PosteGroup = { id: AppelPosteGroup; postes: readonly { id: string; label: string }[] };

export type ExportedRow<Candidature> = { candidature: Candidature; poste: string };

export type ExportedGroup<Candidature> = { id: AppelPosteGroup; rows: ExportedRow<Candidature>[] };

/**
 * the candidatures of each group of postes as the agents read them on the appel: the postes in the order of their group,
 * then the candidatures of each poste in the order of its list
 */
export function exportedCandidaturesOf<Candidature extends SortedCandidature & { posteId: string }>(
  groups: readonly PosteGroup[],
  candidatures: readonly Candidature[],
): ExportedGroup<Candidature>[] {
  const byPoste = Map.groupBy(candidatures, ({ posteId }) => posteId);
  return groups.map(({ id, postes }) => ({
    id,
    rows: postes.flatMap((poste) =>
      sortedCandidatures(byPoste.get(poste.id) ?? []).map((candidature) => ({
        candidature,
        poste: poste.label,
      })),
    ),
  }));
}
