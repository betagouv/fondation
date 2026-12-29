import { type SortedCandidature, sortedCandidatures } from './listed-candidature';
import type { AppelPostGroup } from './targeted-posts';

type PostGroup = { id: AppelPostGroup; posts: readonly { id: string; label: string }[] };

export type ExportedRow<Candidature> = { candidature: Candidature; post: string };

export type ExportedGroup<Candidature> = { id: AppelPostGroup; rows: ExportedRow<Candidature>[] };

/**
 * the candidatures of each group of posts as the agents read them on the appel: the posts in the order of their group,
 * then the candidatures of each post in the order of its list
 */
export function exportedCandidaturesOf<Candidature extends SortedCandidature & { postId: string }>(
  groups: readonly PostGroup[],
  candidatures: readonly Candidature[],
): ExportedGroup<Candidature>[] {
  const byPost = Map.groupBy(candidatures, ({ postId }) => postId);
  return groups.map(({ id, posts }) => ({
    id,
    rows: posts.flatMap((post) =>
      sortedCandidatures(byPost.get(post.id) ?? []).map((candidature) => ({ candidature, post: post.label })),
    ),
  }));
}
