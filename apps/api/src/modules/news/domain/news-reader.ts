export class NewsRead {
  constructor(
    readonly userId: string,
    readonly readAt: Date,
  ) {}
}

export type NewsReaderEvent = NewsRead;

/** a user before the news of its space */
export class NewsReader {
  readonly #messages: NewsReaderEvent[] = [];

  private constructor(
    private readonly userId: string,
    private readonly lastPublishedAt: Date | null,
    private readonly readUpTo: Date,
  ) {}

  get messages(): readonly NewsReaderEvent[] {
    return this.#messages;
  }

  /**
   * @param lastPublishedAt the latest publication of a news the user can see, null without any
   * @param readAt the latest publication the user saw when it last read the news, null if it never did
   */
  static from(props: {
    createdAt: Date;
    lastPublishedAt: Date | null;
    readAt: Date | null;
    userId: string;
  }): NewsReader {
    // an account that never read the news has read those published before it was created
    return new NewsReader(props.userId, props.lastPublishedAt, props.readAt ?? props.createdAt);
  }

  get hasUnreadNews(): boolean {
    return !!this.unreadUpTo;
  }

  /** an admin viewing the application as the user leaves its news unread */
  read(command: { isImpersonated: boolean }): void {
    const { unreadUpTo } = this;
    if (command.isImpersonated || !unreadUpTo) return;

    this.#messages.push(new NewsRead(this.userId, unreadUpTo));
  }

  /** the publication the user would have read up to, null when none came out since its reading */
  private get unreadUpTo(): Date | null {
    return this.lastPublishedAt && this.lastPublishedAt > this.readUpTo ? this.lastPublishedAt : null;
  }
}
