import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { InvalidNewsFiles, NewsDirectory } from './news-directory';

describe('NewsDirectory', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'news-'));
  });

  afterEach(() => rm(directory, { force: true, recursive: true }));

  it('accepts the news of the repository', async () => {
    await expect(NewsDirectory.read(NewsDirectory.PATH)).resolves.toBeInstanceOf(Map);
  });

  it('keys a news by its file name, and skips the other files', async () => {
    const news = { audiences: ['MEMBRE'], category: 'FIX', text: 'Le **tri** des dossiers est rétabli.' };
    await writeFile(join(directory, 'FON-12-2.json'), JSON.stringify(news));
    await writeFile(join(directory, 'README.md'), '# Nouveautés');

    await expect(NewsDirectory.read(directory)).resolves.toEqual(new Map([['FON-12-2', news]]));
  });

  it('lists every faulty file at once', async () => {
    await writeFile(join(directory, 'FON-1b.json'), '{}');
    await writeFile(join(directory, 'FON-2.json'), '{ "audiences": [');
    await writeFile(
      join(directory, 'FON-3.json'),
      JSON.stringify({ audiences: ['MEMBRE'], category: 'FEATURE', text: 'Un **gras ouvert.' }),
    );
    await writeFile(
      join(directory, 'FON-4.json'),
      JSON.stringify({
        audiences: ['SECRETARIAT_GENERAL'],
        category: 'IMPROVEMENT',
        screenshot: { alt: "L'onglet « Dossiers »", file: 'FON-4.png' },
        text: 'Un texte.',
      }),
    );

    const error = await NewsDirectory.read(directory).catch((error: unknown) => error);

    expect(error).toBeInstanceOf(InvalidNewsFiles);
    expect((error as InvalidNewsFiles).message.split('\n').slice(1)).toEqual([
      "FON-1b.json: named FON-<n>.json, or FON-<n>-<k>.json for a ticket's k-th news",
      'FON-2.json: Unexpected end of JSON input',
      'FON-3.json: ',
      '✖ each bold ** is closed',
      '  → at text',
      'FON-4.json: FON-4.png is missing',
    ]);
  });
});
