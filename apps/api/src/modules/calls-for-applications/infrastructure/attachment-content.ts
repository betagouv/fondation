import { Transform, type TransformCallback } from 'node:stream';

import {
  type ApplicationAttachmentFormat,
  FileTooLarge,
  hasSignatureOf,
  SIGNATURE_BYTES,
  UnsupportedFormat,
} from '../domain/application-attachment';

/**
 * Lets the content through while it is of its format and within its limit, whatever the `Content-Length` says. Its
 * refusal fails the upload it feeds, which answers a generic error: `refusal` keeps the reason
 */
class CheckedContent extends Transform {
  refusal: FileTooLarge | UnsupportedFormat | undefined;
  // held back until it tells the format, then let through: undefined once checked
  #head: Buffer | undefined = Buffer.alloc(0);
  #size = 0;

  constructor(
    private readonly format: ApplicationAttachmentFormat,
    private readonly maxBytes: number,
  ) {
    super();
  }

  override _transform(chunk: Buffer, _encoding: BufferEncoding, callback: TransformCallback): void {
    this.#size += chunk.byteLength;
    if (this.#size > this.maxBytes) return callback(this.refuse(new FileTooLarge()));
    if (!this.#head) return callback(null, chunk);

    this.#head = Buffer.concat([this.#head, chunk]);
    if (this.#head.byteLength < SIGNATURE_BYTES) return callback();

    callback(this.checkHead());
  }

  override _flush(callback: TransformCallback): void {
    callback(this.#head ? this.checkHead() : null);
  }

  private checkHead(): UnsupportedFormat | null {
    const head = this.#head ?? Buffer.alloc(0);
    this.#head = undefined;
    if (!hasSignatureOf(this.format, head)) return this.refuse(new UnsupportedFormat());

    this.push(head);
    return null;
  }

  private refuse<E extends FileTooLarge | UnsupportedFormat>(refusal: E): E {
    this.refusal = refusal;
    return refusal;
  }
}

export function checkedContent(format: ApplicationAttachmentFormat, maxBytes: number): CheckedContent {
  return new CheckedContent(format, maxBytes);
}
