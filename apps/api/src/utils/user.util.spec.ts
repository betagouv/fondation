import { fullname, initials, lastNameFirst } from './user.util';

describe('initials', () => {
  it.each`
    firstName         | lastName      | expected
    ${'Michel'}       | ${'Foucault'} | ${'MF'}
    ${'Jean-Jacques'} | ${'Rousseau'} | ${'JJR'}
    ${'Françoise'}    | ${'Héritier'} | ${'FH'}
    ${'Lætitia'}      | ${'Casta'}    | ${'LC'}
  `('initials($firstName $lastName) -> $initials', ({ firstName, lastName, expected }) => {
    expect(initials({ firstName, lastName })).toBe(expected);
  });
});

describe('fullname', () => {
  it('capitalizes the first name and uppercases the last name, joined by a non-breaking space', () => {
    expect(fullname({ firstName: 'michel', lastName: 'Foucault' })).toBe('Michel\u00A0FOUCAULT');
  });
});

describe('lastNameFirst', () => {
  it('uppercases the last name, then capitalizes the first name, as a list sorted by last name reads', () => {
    expect(lastNameFirst({ firstName: 'michel', lastName: 'Foucault' })).toBe('FOUCAULT Michel');
  });
});
