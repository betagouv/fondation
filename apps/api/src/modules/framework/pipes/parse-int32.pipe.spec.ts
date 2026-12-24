import { BadRequestException } from '@nestjs/common';

import { ParseInt32Pipe } from './parse-int32.pipe';

const PARAM = { data: 'positionId', type: 'param' } as const;

describe('ParseInt32Pipe', () => {
  it.each([
    ['0', 0],
    ['2147483647', 2_147_483_647],
    ['-2147483648', -2_147_483_648],
  ])('gives %s as a number', (value, expected) => {
    expect(new ParseInt32Pipe().transform(value, PARAM)).toBe(expected);
  });

  it.each(['2147483648', '-2147483649', '1e3', '7.5', 'sept', ''])(
    'refuses "%s", which an INT cannot hold',
    (value) => {
      expect(() => new ParseInt32Pipe().transform(value, PARAM)).toThrow(BadRequestException);
    },
  );
});
