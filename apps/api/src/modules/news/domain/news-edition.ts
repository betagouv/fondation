import { DateOnly } from '../../../utils/date-only';
import type { Space } from '../../shared/space';

import { type News, NEWS_CATEGORIES } from './news';

type NewsCategory = News['category'];

export const NEWS_CATEGORY_LABELS: Record<NewsCategory, string> = {
  FEATURE: 'Nouvelles fonctionnalités',
  FIX: 'Corrections',
  IMPROVEMENT: 'Améliorations',
};

export type NewsEdition = {
  publishedOn: DateOnly;
  sections: { category: NewsCategory; news: (News & { id: string })[] }[];
};

const byTicket = new Intl.Collator('en', { numeric: true });

/**
 * the news a reader sees, one edition per day of Paris: the deployments of a day share their edition, newest first.
 * Within a section, the news keep the order of their publication, then of their ticket
 */
export function editionsOf(
  publications: readonly { newsId: string; publishedAt: Date }[],
  news: ReadonlyMap<string, News>,
  space: Space,
): NewsEdition[] {
  const sorted = publications.toSorted(
    (a, b) => a.publishedAt.getTime() - b.publishedAt.getTime() || byTicket.compare(a.newsId, b.newsId),
  );

  const days = new Map<string, { publishedOn: DateOnly; news: (News & { id: string })[] }>();
  for (const { newsId, publishedAt } of sorted) {
    // a file deleted from the build only hides its news
    const published = news.get(newsId);
    if (!published?.audiences.includes(space)) continue;
    const publishedOn = DateOnly.fromInstantInParis(publishedAt);
    const key = publishedOn.toDate().toISOString();
    const day = days.get(key) ?? { news: [], publishedOn };
    day.news.push({ ...published, id: newsId });
    days.set(key, day);
  }

  return [...days.values()].toReversed().map(({ news: published, publishedOn }) => ({
    publishedOn,
    sections: NEWS_CATEGORIES.map((category) => ({
      category,
      news: published.filter((item) => item.category === category),
    })).filter((section) => section.news.length > 0),
  }));
}
