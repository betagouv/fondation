import { Readable } from 'node:stream';
import { buffer } from 'node:stream/consumers';

import {
  type ApplicationAttachmentFormat,
  FileTooLarge,
  UnsupportedFormat,
} from '../domain/application-attachment';

import { checkedContent } from './attachment-content';

async function read(format: ApplicationAttachmentFormat, chunks: readonly string[], maxBytes = 1_024) {
  const checked = checkedContent(format, maxBytes);
  const content = await buffer(Readable.from(chunks.map((chunk) => Buffer.from(chunk))).pipe(checked)).then(
    (b) => b.toString(),
    (error: unknown) => error,
  );

  return { content, refusal: checked.refusal };
}

describe('checkedContent', () => {
  it('should let a file through whole, its signature cut between two chunks', async () => {
    expect(await read('pdf', ['%P', 'DF-1.7', '\n%%EOF'])).toEqual({
      content: '%PDF-1.7\n%%EOF',
      refusal: undefined,
    });
  });

  it('should let a text shorter than the bytes its signature reads through', async () => {
    expect(await read('txt', ['Lettre de motivation'])).toEqual({
      content: 'Lettre de motivation',
      refusal: undefined,
    });
  });

  it('should let a file of the largest size through', async () => {
    expect(await read('txt', ['a'.repeat(6), 'b'.repeat(4)], 10)).toEqual({
      content: 'aaaaaabbbb',
      refusal: undefined,
    });
  });

  it('should refuse a file larger than the limit, in the middle of the stream', async () => {
    const { content, refusal } = await read('txt', ['a'.repeat(6), 'b'.repeat(5), 'c'], 10);

    expect({ content, refusal }).toEqual({ content: refusal, refusal: expect.any(FileTooLarge) });
  });

  it('should refuse a file that does not start as its format', async () => {
    const { content, refusal } = await read('pdf', ['PK\x03\x04', 'content']);

    expect({ content, refusal }).toEqual({ content: refusal, refusal: expect.any(UnsupportedFormat) });
  });

  it('should refuse an empty file', async () => {
    const { content, refusal } = await read('txt', []);

    expect({ content, refusal }).toEqual({ content: refusal, refusal: expect.any(UnsupportedFormat) });
  });
});
