import { TitreSchema } from './titre.schema';

describe('TitreSchema', () => {
  it.each([
    ['  le Bâtonnier  ', 'le Bâtonnier'],
    ['le\nBâtonnier', 'le Bâtonnier'],
    ['   ', null],
    [null, null],
  ])('records %j as %j', (titre, recorded) => {
    expect(TitreSchema.parse(titre)).toBe(recorded);
  });
});
