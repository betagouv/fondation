import { NewsRead, NewsReader } from './news-reader';

const userId = '0b5f3c1e-7d2a-4c8e-9f61-2a4b6c8d0e1f';

describe('NewsReader', () => {
  it('has unread news published since its account was created, before any reading', () => {
    const reader = NewsReader.from({
      createdAt: new Date('2026-01-01T00:00:00Z'),
      lastPublishedAt: new Date('2026-03-02T16:00:00Z'),
      readAt: null,
      userId,
    });

    expect(reader.hasUnreadNews).toBe(true);
  });

  it('has no unread news published before its account was created', () => {
    const reader = NewsReader.from({
      createdAt: new Date('2026-03-03T09:00:00Z'),
      lastPublishedAt: new Date('2026-03-02T16:00:00Z'),
      readAt: null,
      userId,
    });

    expect(reader.hasUnreadNews).toBe(false);
  });

  it('has unread news published after its last reading, even on an account created since', () => {
    const reader = NewsReader.from({
      createdAt: new Date('2026-05-01T00:00:00Z'),
      lastPublishedAt: new Date('2026-04-10T08:00:00Z'),
      readAt: new Date('2026-03-02T16:00:00Z'),
      userId,
    });

    expect(reader.hasUnreadNews).toBe(true);
  });

  it('has read the news up to the publication it saw last', () => {
    const reader = NewsReader.from({
      createdAt: new Date('2026-01-01T00:00:00Z'),
      lastPublishedAt: new Date('2026-03-02T16:00:00Z'),
      readAt: new Date('2026-03-02T16:00:00Z'),
      userId,
    });

    expect(reader.hasUnreadNews).toBe(false);
  });

  it('has no unread news when none of its space is published', () => {
    const reader = NewsReader.from({
      createdAt: new Date('2026-01-01T00:00:00Z'),
      lastPublishedAt: null,
      readAt: null,
      userId,
    });

    expect(reader.hasUnreadNews).toBe(false);
  });

  describe('reading the news', () => {
    it('reads them up to the latest publication of its space, not up to the time it opens them', () => {
      const reader = NewsReader.from({
        createdAt: new Date('2026-01-01T00:00:00Z'),
        lastPublishedAt: new Date('2026-03-02T16:00:00Z'),
        readAt: null,
        userId,
      });

      reader.read({ isImpersonated: false });

      expect(reader.messages).toEqual([new NewsRead(userId, new Date('2026-03-02T16:00:00Z'))]);
    });

    it('leaves them unread when an admin opens them in its place', () => {
      const reader = NewsReader.from({
        createdAt: new Date('2026-01-01T00:00:00Z'),
        lastPublishedAt: new Date('2026-03-02T16:00:00Z'),
        readAt: null,
        userId,
      });

      reader.read({ isImpersonated: true });

      expect(reader.messages).toEqual([]);
    });

    it('keeps a reading more recent than the latest publication still in the build', () => {
      const reader = NewsReader.from({
        createdAt: new Date('2026-01-01T00:00:00Z'),
        lastPublishedAt: new Date('2026-03-02T16:00:00Z'),
        readAt: new Date('2026-04-10T08:00:00Z'),
        userId,
      });

      reader.read({ isImpersonated: false });

      expect(reader.messages).toEqual([]);
    });

    it('records nothing once read up to the latest publication', () => {
      const reader = NewsReader.from({
        createdAt: new Date('2026-01-01T00:00:00Z'),
        lastPublishedAt: new Date('2026-03-02T16:00:00Z'),
        readAt: new Date('2026-03-02T16:00:00Z'),
        userId,
      });

      reader.read({ isImpersonated: false });

      expect(reader.messages).toEqual([]);
    });

    it('records nothing when none of its space is published', () => {
      const reader = NewsReader.from({
        createdAt: new Date('2026-01-01T00:00:00Z'),
        lastPublishedAt: null,
        readAt: null,
        userId,
      });

      reader.read({ isImpersonated: false });

      expect(reader.messages).toEqual([]);
    });
  });
});
