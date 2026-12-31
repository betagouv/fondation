import { DateOnly } from '../../../utils/date-only';

import { isVisibleToCandidates, periodOf, yearsOf } from './appel-a-candidatures-period';

const TODAY = new DateOnly(2026, 11, 24);

describe('periodOf', () => {
  it('keeps an appel ongoing on its deadline', () => {
    expect(periodOf({ deadline: TODAY }, TODAY)).toBe('ONGOING');
  });

  it('makes an appel past the day after its deadline', () => {
    expect(periodOf({ deadline: new DateOnly(2026, 11, 23) }, TODAY)).toBe('PAST');
  });

  it('keeps an appel without deadline ongoing', () => {
    expect(periodOf({ deadline: null }, TODAY)).toBe('ONGOING');
  });
});

describe('isVisibleToCandidates', () => {
  it('shows a published appel from its publication day', () => {
    expect(isVisibleToCandidates({ publishedOn: TODAY, status: 'PUBLISHED' }, TODAY)).toBe(true);
  });

  it('hides a published appel until its publication day', () => {
    expect(isVisibleToCandidates({ publishedOn: TODAY.plusDays(1), status: 'PUBLISHED' }, TODAY)).toBe(false);
  });

  it('hides an appel not published, even past its publication day', () => {
    expect(isVisibleToCandidates({ publishedOn: TODAY, status: 'UNPUBLISHED' }, TODAY)).toBe(false);
  });

  it('hides a published appel without publication date', () => {
    expect(isVisibleToCandidates({ publishedOn: null, status: 'PUBLISHED' }, TODAY)).toBe(false);
  });
});

describe('yearsOf', () => {
  it('spans the years from the publication to the deadline', () => {
    expect(
      yearsOf(
        {
          createdOn: new DateOnly(2026, 11, 2),
          deadline: new DateOnly(2027, 1, 15),
          publishedOn: new DateOnly(2026, 12, 1),
        },
        TODAY,
      ),
    ).toEqual([2026, 2027]);
  });

  it('starts at the creation while the appel has no publication date', () => {
    expect(
      yearsOf(
        { createdOn: new DateOnly(2025, 12, 15), deadline: new DateOnly(2026, 1, 31), publishedOn: null },
        TODAY,
      ),
    ).toEqual([2025, 2026]);
  });

  it('runs until today while the appel has no deadline, being still open', () => {
    expect(
      yearsOf({ createdOn: new DateOnly(2025, 12, 15), deadline: null, publishedOn: null }, TODAY),
    ).toEqual([2025, 2026]);
  });

  it('shows at once an appel prepared for next year, from its creation to its publication', () => {
    expect(
      yearsOf(
        { createdOn: TODAY, deadline: new DateOnly(2027, 2, 1), publishedOn: new DateOnly(2027, 1, 4) },
        TODAY,
      ),
    ).toEqual([2026, 2027]);
  });
});
