import { ProcesVerbalMembre } from './proces-verbal-membre';
import { EmptyMembresList, ProcesVerbalMembresList } from './proces-verbal-membre-list';
import * as helpers from './proces-verbal-test-utils';

describe('ProcesVerbalMembresList', () => {
  it('should prevent creating a list without membre', () => {
    expect(() => ProcesVerbalMembresList.from([])).toThrow(EmptyMembresList);
  });

  it('should prevent creating a list without present membre', () => {
    expect(() =>
      ProcesVerbalMembresList.from([
        makeMembre({ isAbsent: true }),
        makeMembre({ isAbsent: true }),
        makeMembre({ isAbsent: true }),
      ]),
    ).toThrow(EmptyMembresList);
  });

  it('should allow creating a list with at least one present membre', () => {
    expect(() =>
      ProcesVerbalMembresList.from([
        makeMembre({ isAbsent: false }),
        makeMembre({ isAbsent: true }),
        makeMembre({ isAbsent: true }),
      ]),
    ).not.toThrow(EmptyMembresList);
  });

  it('should map on membres', () => {
    const result = ProcesVerbalMembresList.from([
      makeMembre({ id: 'membre-1', isAbsent: false }),
      makeMembre({ id: 'membre-2', isAbsent: false }),
      makeMembre({ id: 'membre-3', isAbsent: false }),
    ]).map((x) => x.id);

    expect(result).toEqual(['membre-1', 'membre-2', 'membre-3']);
  });

  it('should compare 2 lists, and be true, when all ids appear in both lists', () => {
    const list1 = ProcesVerbalMembresList.from([
      makeMembre({ id: 'membre-1', isAbsent: false }),
      makeMembre({ id: 'membre-2', isAbsent: false }),
      makeMembre({ id: 'membre-3', isAbsent: false }),
    ]);

    const list2 = ProcesVerbalMembresList.from([
      makeMembre({ id: 'membre-1', isAbsent: false }),
      makeMembre({ id: 'membre-2', isAbsent: false }),
      makeMembre({ id: 'membre-3', isAbsent: false }),
    ]);

    expect(list1.equals(list2)).toBe(true);
  });

  it('should compare 2 lists, and be false, when the compared list has more ids', () => {
    const list1 = ProcesVerbalMembresList.from([
      makeMembre({ id: 'membre-1', isAbsent: false }),
      makeMembre({ id: 'membre-2', isAbsent: false }),
      makeMembre({ id: 'membre-3', isAbsent: false }),
    ]);

    const list2 = ProcesVerbalMembresList.from([
      makeMembre({ id: 'membre-1', isAbsent: false }),
      makeMembre({ id: 'membre-2', isAbsent: false }),
      makeMembre({ id: 'membre-3', isAbsent: false }),
      makeMembre({ id: 'membre-4', isAbsent: false }),
    ]);

    expect(list1.equals(list2)).toBe(false);
  });

  it('should compare 2 lists, and be false, when a membre is absent in one of them', () => {
    const list1 = ProcesVerbalMembresList.from([
      makeMembre({ id: 'membre-1', isAbsent: false }),
      makeMembre({ id: 'membre-2', isAbsent: false }),
    ]);

    const list2 = ProcesVerbalMembresList.from([
      makeMembre({ id: 'membre-1', isAbsent: false }),
      makeMembre({ id: 'membre-2', isAbsent: true }),
    ]);

    expect(list1.equals(list2)).toBe(false);
  });

  it('should compare 2 lists, and be false, when the compared list has an unknown id', () => {
    const list1 = ProcesVerbalMembresList.from([
      makeMembre({ id: 'membre-1', isAbsent: false }),
      makeMembre({ id: 'membre-2', isAbsent: false }),
      makeMembre({ id: 'membre-3', isAbsent: false }),
    ]);

    const list2 = ProcesVerbalMembresList.from([
      makeMembre({ id: 'membre-1', isAbsent: false }),
      makeMembre({ id: 'membre-2', isAbsent: false }),
      makeMembre({ id: 'membre-4', isAbsent: false }),
    ]);

    expect(list1.equals(list2)).toBe(false);
  });
});

function makeMembre(props: Partial<Parameters<(typeof ProcesVerbalMembre)['from']>[0]>): ProcesVerbalMembre {
  return ProcesVerbalMembre.from(helpers.makeMembre(props));
}
