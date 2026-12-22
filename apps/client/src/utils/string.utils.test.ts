import { capitalize, formatPhoneNumber, matchesSearch, requiresElision } from './string.utils';

describe('matchesSearch', () => {
  it.each([
    ['Tribunal judiciaire de Béziers', 'beziers', true],
    ['Tribunal judiciaire de Béziers', '  BÉZ ', true],
    ['Tribunal judiciaire de Lyon', 'paris', false],
    ['Sophie\u00A0SIÈGE', 'sophie  siege', true],
  ])('finds %s with %j: %s', (label, search, found) => {
    expect(matchesSearch(label, search)).toBe(found);
  });
});

describe('capitalize', () => {
  it.each([
    ['jean-baptiste', 'Jean-Baptiste'],
    ['lætitia', 'Lætitia'],
    ['he\u0301le\u0300ne', 'He\u0301le\u0300ne'],
  ])('capitalizes %j as %j', (input, expected) => {
    expect(capitalize(input)).toBe(expected);
  });
});

describe('requiresElision', () => {
  it.each([
    ['AUBRY Gaspard', true],
    ['ÉLIE Marc', true],
    ['HUGO Anne', true],
    ['KOFFI Aminata', false],
    ['', false],
  ])('returns %s for "%s"', (word, expected) => {
    expect(requiresElision(word)).toBe(expected);
  });
});

describe('formatPhoneNumber', () => {
  it.each([
    ['0663081211', '06 63 08 12 11'],
    ['06620037 17', '06 62 00 37 17'],
    ['06.12.34.56.78', '06 12 34 56 78'],
    ['06-12-34-56-78', '06 12 34 56 78'],
    ['+33 6 63 08 12 11', '+33 6 63 08 12 11'],
  ])('formats %s as %s', (input, expected) => {
    expect(formatPhoneNumber(input)).toBe(expected);
  });
});
