import { capitalize } from './capitalize';

describe('string utils', () => {
  describe('capitalize', () => {
    it.each`
      input                   | expected
      ${'jean-baptiste'}      | ${'Jean-Baptiste'}
      ${'jérémie'}            | ${'Jérémie'}
      ${'JÉRÉMIE'}            | ${'JÉRÉMIE'}
      ${'lætitia'}            | ${'Lætitia'}
      ${'marie-lætitia'}      | ${'Marie-Lætitia'}
      ${'he\u0301le\u0300ne'} | ${'He\u0301le\u0300ne'}
    `(`should convert "$input" into "$expected"`, ({ input, expected }) => {
      expect(capitalize(input)).toBe(expected);
    });
  });
});
