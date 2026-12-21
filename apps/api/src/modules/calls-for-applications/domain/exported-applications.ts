import { type SortedApplication, sortedApplications } from './listed-application';
import type { CallPostGroup } from './targeted-posts';

type PostGroup = { id: CallPostGroup; posts: readonly { id: string; label: string }[] };

export type ExportedRow<Application> = { application: Application; post: string };

export type ExportedGroup<Application> = { id: CallPostGroup; rows: ExportedRow<Application>[] };

/**
 * the applications of each group of posts as the agents read them on the call: the posts in the order of their group,
 * then the applications of each post in the order of its list
 */
export function exportedApplicationsOf<Application extends SortedApplication & { postId: string }>(
  groups: readonly PostGroup[],
  applications: readonly Application[],
): ExportedGroup<Application>[] {
  const byPost = Map.groupBy(applications, ({ postId }) => postId);
  return groups.map(({ id, posts }) => ({
    id,
    rows: posts.flatMap((post) =>
      sortedApplications(byPost.get(post.id) ?? []).map((application) => ({ application, post: post.label })),
    ),
  }));
}
