import { DateOnly } from '../../../utils/date-only';

import type { News } from './news';
import { editionsOf } from './news-edition';

const feature: News = {
  audiences: ['MEMBRE'],
  category: 'FEATURE',
  help: true,
  route: '/dossiers',
  text: 'Un **ajout**.',
};

describe('editionsOf', () => {
  it('dates an edition on the day of Paris of its publication', () => {
    const editions = editionsOf(
      [{ newsId: 'FON-1', publishedAt: new Date('2026-03-02T23:30:00Z') }],
      new Map([['FON-1', feature]]),
      'MEMBRE',
    );

    expect(editions).toEqual([
      {
        previousEdition: null,
        publishedOn: new DateOnly(2026, 3, 3),
        sections: [{ category: 'FEATURE', news: [{ ...feature, id: 'FON-1' }] }],
      },
    ]);
  });

  it('merges the publications of a day of Paris, newest edition first, sections and news in their order', () => {
    const improvement: News = { audiences: ['MEMBRE'], category: 'IMPROVEMENT', text: 'Un **mieux**.' };
    const fix: News = { audiences: ['MEMBRE'], category: 'FIX', text: 'Une **correction**.' };

    const editions = editionsOf(
      [
        { newsId: 'FON-4', publishedAt: new Date('2026-03-02T08:00:00Z') },
        { newsId: 'FON-10', publishedAt: new Date('2026-03-03T08:00:00Z') },
        { newsId: 'FON-2', publishedAt: new Date('2026-03-03T08:00:00Z') },
        { newsId: 'FON-9', publishedAt: new Date('2026-03-03T08:00:00Z') },
        { newsId: 'FON-1', publishedAt: new Date('2026-03-02T23:30:00Z') },
        { newsId: 'FON-5', publishedAt: new Date('2026-03-02T22:00:00Z') },
      ],
      new Map([
        ['FON-1', feature],
        ['FON-10', feature],
        ['FON-2', fix],
        ['FON-4', improvement],
        ['FON-5', feature],
        ['FON-9', feature],
      ]),
      'MEMBRE',
    );

    expect(editions).toEqual([
      {
        previousEdition: { publishedOn: new DateOnly(2026, 3, 2) },
        publishedOn: new DateOnly(2026, 3, 3),
        sections: [
          {
            category: 'FEATURE',
            news: [
              { ...feature, id: 'FON-1' },
              { ...feature, id: 'FON-9' },
              { ...feature, id: 'FON-10' },
            ],
          },
          { category: 'FIX', news: [{ ...fix, id: 'FON-2' }] },
        ],
      },
      {
        previousEdition: null,
        publishedOn: new DateOnly(2026, 3, 2),
        sections: [
          { category: 'FEATURE', news: [{ ...feature, id: 'FON-5' }] },
          { category: 'IMPROVEMENT', news: [{ ...improvement, id: 'FON-4' }] },
        ],
      },
    ]);
  });

  it("keeps the news of the reader's space that are published and still written, without an empty edition", () => {
    const forBoth: News = { ...feature, audiences: ['SECRETARIAT_GENERAL', 'MEMBRE'] };
    const forSecretariat: News = { ...feature, audiences: ['SECRETARIAT_GENERAL'] };

    const editions = editionsOf(
      [
        { newsId: 'FON-1', publishedAt: new Date('2026-03-02T08:00:00Z') },
        { newsId: 'FON-2', publishedAt: new Date('2026-03-02T08:00:00Z') },
        { newsId: 'FON-3', publishedAt: new Date('2026-04-10T08:00:00Z') },
        { newsId: 'FON-99', publishedAt: new Date('2026-05-20T08:00:00Z') },
      ],
      new Map([
        ['FON-1', forBoth],
        ['FON-2', forSecretariat],
        ['FON-3', forSecretariat],
        ['FON-4', feature],
      ]),
      'MEMBRE',
    );

    expect(editions).toEqual([
      {
        previousEdition: null,
        publishedOn: new DateOnly(2026, 3, 2),
        sections: [{ category: 'FEATURE', news: [{ ...forBoth, id: 'FON-1' }] }],
      },
    ]);
  });

  it('dates the previous edition among those of the reader, past a day the reader has nothing', () => {
    const forSecretariat: News = { ...feature, audiences: ['SECRETARIAT_GENERAL'] };

    const editions = editionsOf(
      [
        { newsId: 'FON-1', publishedAt: new Date('2026-03-02T08:00:00Z') },
        { newsId: 'FON-2', publishedAt: new Date('2026-04-10T08:00:00Z') },
        { newsId: 'FON-3', publishedAt: new Date('2026-05-20T08:00:00Z') },
      ],
      new Map([
        ['FON-1', feature],
        ['FON-2', forSecretariat],
        ['FON-3', feature],
      ]),
      'MEMBRE',
    );

    expect(editions.map(({ previousEdition }) => previousEdition)).toEqual([
      { publishedOn: new DateOnly(2026, 3, 2) },
      null,
    ]);
  });
});
