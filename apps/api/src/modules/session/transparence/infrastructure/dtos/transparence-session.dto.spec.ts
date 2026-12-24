import { describe, expect, it } from 'vitest';

import { UpdateNominationSessionDto } from './transparence-session.dto';

const UPDATE = {
  date: '2027-01-08',
  dsjPresentationDate: '2027-01-15',
  dueDate: '2027-03-01',
  name: 'Transparence du 8 janvier 2027',
  observationsClosingDate: '2027-01-22',
  positionStartDate: '2027-09-01',
};

const isAccepted = (update: object) => UpdateNominationSessionDto.schema.safeParse(update).success;

describe('UpdateNominationSessionDto', () => {
  it('should accept the dates of a session', () => {
    expect(isAccepted(UPDATE)).toBe(true);
  });

  it.each(['date', 'dsjPresentationDate', 'dueDate', 'observationsClosingDate', 'positionStartDate'])(
    'should refuse a %s whose year was typed on two digits',
    (field) => {
      expect(isAccepted({ ...UPDATE, [field]: '0027-01-15' })).toBe(false);
    },
  );

  it.each(['2000-01-01', '2100-12-31'])('should accept %s, at the edge of the range', (date) => {
    expect(isAccepted({ ...UPDATE, dsjPresentationDate: date })).toBe(true);
  });

  it.each(['1999-12-31', '2101-01-01'])('should refuse %s, just out of the range', (date) => {
    expect(isAccepted({ ...UPDATE, dsjPresentationDate: date })).toBe(false);
  });
});
