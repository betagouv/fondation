import { exec, spawn } from 'node:child_process';
import { PassThrough, Transform, type Duplex, type TransformCallback, type Writable } from 'node:stream';

import { Logger, OnApplicationBootstrap } from '@nestjs/common';

import { FILE_MIME_TYPES, type FileMimeType } from '../mime-type';

import { type FileSanitizer } from './sanitizer';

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

  async onApplicationBootstrap() {
    exec(`gs --version`, (error) => {
      if (error) {
        this.available = false;
      } else {
        this.available = true;
      }
    });
  }
}

/** a damaged file can repeat its warnings on every page: past this length, they would only fill the logs */
const MAX_MESSAGES_LENGTH = 4096;

/**
 * only the exit code tells a failure: ghostscript also writes warnings on stderr, such as a font cache it cannot write
 * @see https://www.jameskerr.blog/posts/pipe-nodejs-readable-stream-into-child-process/
 */
class GhostscriptPdfTransform extends Transform {
  private readonly logger = new Logger(PdfSanitizer.name);
  #stdin!: Writable;
  #exitCode: number | null | undefined;
  #onClose: (() => void) | undefined;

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
      { stdio: ['pipe', 'pipe', 'pipe'] },
    );

    let messages = '';

    gs.on('error', (err) => this.destroy(err));
    // 'close' comes once ghostscript has exited and its output has been read to the end
    gs.on('close', (code, signal) => {
      this.#exitCode = code;
      if (code !== 0) this.destroy(new Error(`ghostscript exited with ${code ?? signal}: ${messages}`));
      else if (messages) this.logger.warn(`ghostscript: ${messages}`);
      this.#onClose?.();
    });

    // a ghostscript that stops reading has failed: its exit code tells it
    gs.stdin.on('error', (err) => {
      if (!('code' in err && err.code === 'EPIPE')) this.destroy(err);
    });

    gs.stdout.on('data', (data) => this.push(data)).on('error', (err) => this.destroy(err));

    gs.stderr
      .setEncoding('utf8')
      .on('data', (data: string) => {
        if (messages.length < MAX_MESSAGES_LENGTH) messages += data;
      })
      .on('error', (err) => this.destroy(err));

    this.#stdin = gs.stdin;

    callback();
  }

  _transform(chunk: any, encoding: BufferEncoding, callback: TransformCallback) {
    if (this.#stdin.write(chunk, encoding)) {
      process.nextTick(callback);
    } else {
      this.#stdin.once('drain', callback);
    }
  }

  /** a failure has already destroyed the stream: only a success ends it */
  _flush(callback: TransformCallback) {
    this.#onClose = () => {
      if (this.#exitCode === 0) callback();
    };
    this.#stdin.end();
    if (this.#exitCode !== undefined) this.#onClose();
  }
}
