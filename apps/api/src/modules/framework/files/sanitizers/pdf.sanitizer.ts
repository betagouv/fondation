import { exec, spawn, type ChildProcessByStdio } from 'node:child_process';
import { tmpdir } from 'node:os';
import {
  PassThrough,
  Transform,
  type Duplex,
  type Readable,
  type TransformCallback,
  type Writable,
} from 'node:stream';

import { Logger, OnApplicationBootstrap } from '@nestjs/common';

import { FILE_MIME_TYPES, type FileMimeType } from '../mime-type';

import { type FileSanitizer } from './sanitizer';

const VERSION_CHECK_TIMEOUT_MS = 10_000;

/**
 * This class calls ghostscript, to print the pdf, and by doing so to "flatten" it,
 * effectively stripping it from any script. This might take some time
 */
export class PdfSanitizer implements OnApplicationBootstrap, FileSanitizer {
  private available = false;

  handles(mimeType: FileMimeType): boolean {
    return this.available && mimeType === FILE_MIME_TYPES.pdf;
  }

  sanitize(): Duplex {
    if (!this.available) {
      return new PassThrough();
    }

    return new GhostscriptPdfTransform();
  }

  /** the start of the API waits for the check since a PDF sent before it ends would be stored without being printed again */
  async onApplicationBootstrap() {
    this.available = await new Promise((resolve) =>
      exec('gs --version', { timeout: VERSION_CHECK_TIMEOUT_MS }, (error) => resolve(!error)),
    );
  }
}

/** a file Ghostscript cannot print: the user can fix it, by saving it again as a PDF */
export class UnprintablePdf extends Error {}

/** a damaged file can repeat its warnings on every page: past this length, they would only fill the logs */
const MAX_MESSAGES_LENGTH = 4096;

/** what pdfwrite writes first */
const PDF_HEADER = Buffer.from('%PDF-');

/**
 * stderr tells no failure: ghostscript also writes warnings there, such as a font cache it cannot write. Its exit code,
 * whether it read the file to the end and whether it printed a PDF do
 * @see https://www.jameskerr.blog/posts/pipe-nodejs-readable-stream-into-child-process/
 */
class GhostscriptPdfTransform extends Transform {
  private readonly logger = new Logger(PdfSanitizer.name);
  #gs!: ChildProcessByStdio<Writable, Readable, Readable>;
  /** set once the whole file has been written: ghostscript waits for its end before printing it */
  #flushed: TransformCallback | undefined;

  _construct(callback: TransformCallback): void {
    const gs = spawn(
      'gs',
      [
        '-dSAFER',
        '-dNOOUTERSAVE',
        '-dBATCH',
        '-dNOPAUSE',
        '-sDEVICE=pdfwrite',
        '-dCompatibilityLevel=1.7',
        '-q',
        '-sOutputFile=-',
        '-',
      ],
      {
        // fontconfig finds no writable cache on Scalingo (/app/.cache): without one, it scans every font for each file
        env: { ...process.env, XDG_CACHE_HOME: tmpdir() },
        stdio: ['pipe', 'pipe', 'pipe'],
      },
    );

    let messages = '';
    let head = Buffer.alloc(0);

    gs.on('error', (err) => this.destroy(err));
    // 'close' comes once ghostscript has exited and its output has been read to the end
    gs.on('close', (code, signal) => {
      // killed by the system, short of memory for one: the file is not at fault
      if (signal) {
        this.destroy(new Error(`ghostscript was killed by ${signal}: ${messages}`));
        return;
      }

      // the answer to a refused file names no cause: its messages stay in the logs
      if (messages) this.logger.warn(`ghostscript: ${messages}`);
      if (code !== 0) this.destroy(new UnprintablePdf(`ghostscript exited with ${code}`));
      // a PostScript file under a .pdf name can quit before its end: past the pipe buffer, the rest would wait forever
      else if (!this.#flushed)
        this.destroy(new UnprintablePdf('ghostscript stopped before the end of the file'));
      // a file within the pipe buffer is already written when ghostscript quits: only its output tells
      else if (!head.equals(PDF_HEADER)) this.destroy(new UnprintablePdf('ghostscript printed no PDF'));
      else this.#flushed();
    });

    // a ghostscript that stops reading exits: 'close' tells how
    gs.stdin.on('error', (err) => {
      if (!('code' in err && err.code === 'EPIPE')) this.destroy(err);
    });

    gs.stdout
      .on('data', (data: Buffer) => {
        if (head.length < PDF_HEADER.length)
          head = Buffer.concat([head, data.subarray(0, PDF_HEADER.length - head.length)]);
        this.push(data);
      })
      .on('error', (err) => this.destroy(err));

    gs.stderr
      .setEncoding('utf8')
      .on('data', (data: string) => {
        if (messages.length < MAX_MESSAGES_LENGTH) messages += data;
      })
      .on('error', (err) => this.destroy(err));

    this.#gs = gs;

    callback();
  }

  _transform(chunk: any, encoding: BufferEncoding, callback: TransformCallback) {
    if (this.#gs.stdin.write(chunk, encoding)) {
      process.nextTick(callback);
    } else {
      this.#gs.stdin.once('drain', callback);
    }
  }

  /** a failure destroys the stream: only a success ends it, once ghostscript has closed */
  _flush(callback: TransformCallback) {
    this.#flushed = callback;
    this.#gs.stdin.end();
  }

  /** an upload that fails halfway leaves ghostscript waiting for the end of the file */
  _destroy(error: Error | null, callback: (error: Error | null) => void) {
    this.#gs?.kill();
    callback(error);
  }
}
