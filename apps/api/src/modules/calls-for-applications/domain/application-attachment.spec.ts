import { formatOf, UnsupportedFormat } from './application-attachment';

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
