import { DateOnly } from '../../../utils/date-only';
import type { Space } from '../../shared/space';

import { type News, NEWS_CATEGORIES, newsFor } from './news';

type NewsCategory = News['category'];

export const NEWS_CATEGORY_LABELS: Record<NewsCategory, string> = {
  FEATURE: 'Nouvelles fonctionnalités',
  FIX: 'Corrections',
  IMPROVEMENT: 'Améliorations',
};

export type NewsEdition = {
  /** the edition before it among those of the reader, null for the oldest */
  previousEdition: { publishedOn: DateOnly } | null;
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

  const readable = newsFor(space, news);
  const days = new Map<string, { publishedOn: DateOnly; news: (News & { id: string })[] }>();
  for (const { newsId, publishedAt } of sorted) {
    const published = readable.get(newsId);
    if (!published) continue;
    const publishedOn = DateOnly.fromInstantInParis(publishedAt);
    const key = publishedOn.toDate().toISOString();
    const day = days.get(key) ?? { news: [], publishedOn };
    day.news.push({ ...published, id: newsId });
    days.set(key, day);
  }

  const newestFirst = [...days.values()].toReversed();
  return newestFirst.map(({ news: published, publishedOn }, index) => {
    const previous = newestFirst.at(index + 1);
    return {
      previousEdition: previous ? { publishedOn: previous.publishedOn } : null,
      publishedOn,
      sections: NEWS_CATEGORIES.map((category) => ({
        category,
        news: published.filter((item) => item.category === category),
      })).filter((section) => section.news.length > 0),
    };
  });
}
