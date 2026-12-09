/** a user before the news of its space */
export class NewsReader {
  private constructor(
    private readonly lastPublishedAt: Date | null,
    private readonly readUpTo: Date,
  ) {}

  /**
   * @param lastPublishedAt the latest publication of a news the user can see, null without any
   * @param readAt the latest publication the user saw when it last read the news, null if it never did
   */
  static from(props: { createdAt: Date; lastPublishedAt: Date | null; readAt: Date | null }): NewsReader {
    // an account that never read the news has read those published before it was created
    return new NewsReader(props.lastPublishedAt, props.readAt ?? props.createdAt);
  }

  get hasUnreadNews(): boolean {
    return !!this.lastPublishedAt && this.lastPublishedAt > this.readUpTo;
  }
}
