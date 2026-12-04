import { formatOf, hasSignatureOf, UnsupportedFormat } from './application-attachment';

describe('hasSignatureOf', () => {
  it.each([
    ['pdf', Buffer.from('%PDF-1.7\n%âãÏÓ')],
    // readers look for it within the first KiB, after what a mail gateway or a scanner put before it
    ['pdf', Buffer.concat([Buffer.alloc(1_019, ' '), Buffer.from('%PDF-1.7')])],
    ['doc', Buffer.from('d0cf11e0a1b11ae1000000000000', 'hex')],
    ['docx', Buffer.from('504b0304140006000800', 'hex')],
    ['txt', Buffer.from('Lettre de motivation', 'utf8')],
    ['txt', Buffer.concat([Buffer.alloc(1_024, 'a'), Buffer.from([0])])],
    ['txt', Buffer.concat([Buffer.from('fffe', 'hex'), Buffer.from('Lettre de motivation', 'utf16le')])],
    ['txt', Buffer.from('feff004c00650074', 'hex')],
  ] as const)('recognises a %s by its first bytes', (format, head) => {
    expect(hasSignatureOf(format, head)).toBe(true);
  });

  it.each([
    ['pdf', Buffer.from('89504e470d0a1a0a', 'hex')],
    ['pdf', Buffer.from('%PDF')],
    ['pdf', Buffer.concat([Buffer.alloc(1_020, ' '), Buffer.from('%PDF-1.7')])],
    ['txt', Buffer.from('Lettre de motivation', 'utf16le')],
    ['doc', Buffer.from('%PDF-1.7')],
    ['docx', Buffer.from('d0cf11e0a1b11ae1', 'hex')],
    ['txt', Buffer.from('Lettre\0de motivation')],
  ] as const)('refuses a %s that starts otherwise', (format, head) => {
    expect(hasSignatureOf(format, head)).toBe(false);
  });

  it.each(['doc', 'docx', 'pdf', 'txt'] as const)('refuses an empty %s', (format) => {
    expect(hasSignatureOf(format, Buffer.alloc(0))).toBe(false);
  });
});

describe('formatOf', () => {
  it.each([
    ['application/pdf', 'pdf'],
    ['application/msword', 'doc'],
    ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'docx'],
    ['text/plain', 'txt'],
  ])('reads %s as a %s', (contentType, format) => {
    expect(formatOf(contentType)).toBe(format);
  });

  it('reads a text with its charset, whatever the case', () => {
    expect(formatOf('Text/Plain; charset=UTF-8')).toBe('txt');
  });

  it.each([['image/png'], ['application/octet-stream'], [''], [undefined]])('refuses %s', (contentType) => {
    expect(() => formatOf(contentType)).toThrow(UnsupportedFormat);
  });
});
