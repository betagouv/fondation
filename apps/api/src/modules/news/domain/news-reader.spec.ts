import { NewsReader } from './news-reader';

describe('NewsReader', () => {
  it('has unread news published since its account was created, before any reading', () => {
    const reader = NewsReader.from({
      createdAt: new Date('2026-01-01T00:00:00Z'),
      lastPublishedAt: new Date('2026-03-02T16:00:00Z'),
      readAt: null,
    });

    expect(reader.hasUnreadNews).toBe(true);
  });

  it('has no unread news published before its account was created', () => {
    const reader = NewsReader.from({
      createdAt: new Date('2026-03-03T09:00:00Z'),
      lastPublishedAt: new Date('2026-03-02T16:00:00Z'),
      readAt: null,
    });

    expect(reader.hasUnreadNews).toBe(false);
  });

  it('has unread news published after its last reading, even on an account created since', () => {
    const reader = NewsReader.from({
      createdAt: new Date('2026-05-01T00:00:00Z'),
      lastPublishedAt: new Date('2026-04-10T08:00:00Z'),
      readAt: new Date('2026-03-02T16:00:00Z'),
    });

    expect(reader.hasUnreadNews).toBe(true);
  });

  it('has read the news up to the publication it saw last', () => {
    const reader = NewsReader.from({
      createdAt: new Date('2026-01-01T00:00:00Z'),
      lastPublishedAt: new Date('2026-03-02T16:00:00Z'),
      readAt: new Date('2026-03-02T16:00:00Z'),
    });

    expect(reader.hasUnreadNews).toBe(false);
  });

  it('has no unread news when none of its space is published', () => {
    const reader = NewsReader.from({
      createdAt: new Date('2026-01-01T00:00:00Z'),
      lastPublishedAt: null,
      readAt: null,
    });

    expect(reader.hasUnreadNews).toBe(false);
  });
});
