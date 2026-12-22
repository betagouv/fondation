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
});
