import { describe, expect, it } from 'vitest';

import { isSameContent } from './same-content';

const TEXT = '<p>Avis</p>';
const IMAGE = '<img src="https://api.test/1" data-file-id="file-1" data-file-name="1.png">';
const OTHER_IMAGE = '<img src="https://api.test/2" data-file-id="file-2" data-file-name="2.png">';

describe('isSameContent', () => {
  it.each([
    ['an image', IMAGE, IMAGE.replace('/1"', '/renewed"')],
    [
      'a video',
      '<video src="https://api.test/3" data-file-id="file-3"></video>',
      '<video src="https://api.test/renewed" data-file-id="file-3"></video>',
    ],
  ])('ignores the renewed address of %s', (_media, saved, written) => {
    expect(isSameContent(TEXT + saved, TEXT + written)).toBe(true);
  });

  it.each([
    [
      'a text edited beside a renewed address',
      TEXT + IMAGE,
      '<p>Avis favorable</p>' + IMAGE.replace('/1"', '/renewed"'),
    ],
    ['a text just emptied', TEXT, '<p></p>'],
    ['an image still uploading', TEXT, `${TEXT}<img-preview></img-preview>`],
    ['an image added', TEXT, TEXT + IMAGE],
    ['an image removed', TEXT + IMAGE, TEXT],
    ['an image replaced at the same address', TEXT + IMAGE, TEXT + IMAGE.replace('file-1', 'file-2')],
    ['an image moved', TEXT + IMAGE, IMAGE + TEXT],
    ['two images swapped', IMAGE + OTHER_IMAGE, OTHER_IMAGE + IMAGE],
    ['an image resized', IMAGE, IMAGE.replace('src=', 'width="200" height="100" src=')],
    [
      'another address for an image without a file',
      '<img src="https://a.test">',
      '<img src="https://b.test">',
    ],
  ])('sees %s', (_change, saved, written) => {
    expect(isSameContent(saved, written)).toBe(false);
  });
});
