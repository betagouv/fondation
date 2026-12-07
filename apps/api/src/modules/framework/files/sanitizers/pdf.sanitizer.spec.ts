import assert from 'node:assert';
import { chmod, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough, Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import { FILE_MIME_TYPES } from '../mime-type';

import { PdfSanitizer } from './pdf.sanitizer';

describe('PdfSanitizer', () => {
  let bin: string;

  beforeEach(async () => {
    bin = await mkdtemp(join(tmpdir(), 'ghostscript-'));
    vi.stubEnv('PATH', `${bin}:${process.env.PATH}`);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(bin, { force: true, recursive: true });
  });

  /** stands in for ghostscript: answers the version check, then runs the given script on the file */
  async function sanitizerWithGhostscript(script: string): Promise<PdfSanitizer> {
    await writeFile(join(bin, 'gs'), `#!/bin/sh\n[ "$1" = --version ] && exit 0\n${script}\n`);
    await chmod(join(bin, 'gs'), 0o755);

    const sanitizer = new PdfSanitizer();
    await sanitizer.onApplicationBootstrap();
    await vi.waitFor(() => expect(sanitizer.handles(FILE_MIME_TYPES.pdf)).toBe(true));
    return sanitizer;
  }

  async function sanitize(sanitizer: PdfSanitizer, content: string): Promise<string> {
    const chunks = await Array.fromAsync(Readable.from([Buffer.from(content)]).pipe(sanitizer.sanitize()));
    return Buffer.concat(chunks).toString();
  }

  it('keeps the printed file when ghostscript only warns', async () => {
    const sanitizer = await sanitizerWithGhostscript(
      'cat; echo "Fontconfig error: No writable cache directories" >&2',
    );

    await expect(sanitize(sanitizer, '%PDF-1.7 printed')).resolves.toBe('%PDF-1.7 printed');
  });

  it('fails with the messages of ghostscript when it cannot print the file', async () => {
    const sanitizer = await sanitizerWithGhostscript(
      'cat > /dev/null; echo "Unrecoverable error" >&2; exit 1',
    );

    await expect(sanitize(sanitizer, '%PDF-1.7 damaged')).rejects.toThrow(
      'ghostscript exited with 1: Unrecoverable error',
    );
  });

  it('fails rather than waits when ghostscript stops before the end of a file larger than its pipe', async () => {
    const sanitizer = await sanitizerWithGhostscript('exit 0');

    await expect(sanitize(sanitizer, `%!PS\nquit\n${' '.repeat(1024 * 1024)}`)).rejects.toThrow(
      'ghostscript stopped before the end of the file',
    );
  });

  it('fails when ghostscript stops early on a file within its pipe, printing nothing', async () => {
    const sanitizer = await sanitizerWithGhostscript('head -c 5 > /dev/null; exit 0');

    await expect(sanitize(sanitizer, `%!PS\nquit\n${' '.repeat(1000)}`)).rejects.toThrow(
      'ghostscript printed no PDF',
    );
  });

  it('stops ghostscript when the upload fails halfway', async () => {
    const sanitizer = await sanitizerWithGhostscript(`echo $$ > "${bin}/pid"; exec cat > /dev/null`);
    const upload = new Readable({ read() {} });
    upload.push(Buffer.from('%PDF-1.7 first part'));

    const sanitized = pipeline(upload, sanitizer.sanitize(), new PassThrough().resume());
    const pid = await vi.waitFor(
      async () => Number(await readFile(join(bin, 'pid'), 'utf8')) || assert.fail(),
    );
    upload.destroy(new Error('connection lost'));

    await expect(sanitized).rejects.toThrow('connection lost');
    await vi.waitFor(() => expect(() => process.kill(pid, 0)).toThrow());
  });
});
