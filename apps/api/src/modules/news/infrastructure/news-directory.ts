import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { type News, newsSchema } from '../domain/news';

const NEWS_FILE = /^(FON-\d+(?:-\d+)?)\.json$/;

/** the directory of the news files, which the e2e point at their fixtures */
export const NEWS_PATH = Symbol();

export class InvalidNewsFiles extends Error {}

/** reads apps/api/news once at startup: a faulty file stops the API rather than an announcement */
@Injectable()
export class NewsDirectory implements OnModuleInit {
  // the same depth from src and from dist
  static readonly PATH = join(__dirname, '..', '..', '..', '..', 'news');

  private loadedNews: ReadonlyMap<string, News> = new Map();

  constructor(@Inject(NEWS_PATH) private readonly path: string) {}

  /** keyed by the file name without its extension, such as FON-891 */
  get news(): ReadonlyMap<string, News> {
    return this.loadedNews;
  }

  /** @param file the name a loaded news gives its screenshot, never one taken from a request */
  readScreenshot(file: string): Promise<Buffer> {
    return readFile(join(this.path, file));
  }

  async onModuleInit(): Promise<void> {
    this.loadedNews = await NewsDirectory.read(this.path);
  }

  /** @throws InvalidNewsFiles listing every faulty file at once */
  static async read(directory: string): Promise<Map<string, News>> {
    const names = await readdir(directory);
    const files = names.filter((name) => name.endsWith('.json')).sort();
    const contents = await Promise.all(files.map((name) => readFile(join(directory, name), 'utf-8')));

    const news = new Map<string, News>();
    const errors: string[] = [];
    for (const [index, name] of files.entries()) {
      const checked = NewsDirectory.check(name, contents[index]!, names);
      if (typeof checked === 'string') errors.push(`${name}: ${checked}`);
      else news.set(checked.id, checked.news);
    }
    if (errors.length > 0) throw new InvalidNewsFiles(`Invalid files in ${directory}\n${errors.join('\n')}`);

    return news;
  }

  /** @return the reason why the file is faulty */
  private static check(
    name: string,
    content: string,
    siblings: readonly string[],
  ): string | { id: string; news: News } {
    const id = NEWS_FILE.exec(name)?.[1];
    if (!id) return "named FON-<n>.json, or FON-<n>-<k>.json for a ticket's k-th news";

    let json: unknown;
    try {
      json = JSON.parse(content);
    } catch (error) {
      return (error as Error).message;
    }

    const result = newsSchema.safeParse(json);
    if (!result.success) return `\n${z.prettifyError(result.error)}`;

    const screenshot = result.data.screenshot?.file;
    if (screenshot && !siblings.includes(screenshot)) return `${screenshot} is missing`;

    return { id, news: result.data };
  }
}
