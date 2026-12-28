import { watchedPositionOf } from './watched-position';

describe('watchedPositionOf', () => {
  it.each([
    [
      { functionId: 'PP', gradeId: 'HH', juridictionId: 'CA  AGEN', juridictionTypeId: 'CA' },
      'COUR_D_APPEL_FIRST_PRESIDENT',
    ],
    [
      { functionId: 'ACC', gradeId: 'II', juridictionId: 'CC  PARIS', juridictionTypeId: 'CC' },
      'AUDITOR_FIRST_GRADE',
    ],
    [
      { functionId: 'PP', gradeId: 'HH', juridictionId: 'CC  PARIS', juridictionTypeId: 'CC' },
      'FIRST_PRESIDENT',
    ],
    [
      { functionId: 'P', gradeId: 'I', juridictionId: 'TJ  AGEN', juridictionTypeId: 'TJ' },
      'TRIBUNAL_JUDICIAIRE_PRESIDENT',
    ],
    [
      { functionId: 'P', gradeId: 'I', juridictionId: 'TPI NOUMEA', juridictionTypeId: 'TPI' },
      'TRIBUNAL_JUDICIAIRE_PRESIDENT',
    ],
    [
      {
        functionId: 'P',
        gradeId: 'I',
        juridictionId: 'TSA SAINT PIERRE ET MIQUELON',
        juridictionTypeId: 'TSA',
      },
      'COUR_D_APPEL_FIRST_PRESIDENT',
    ],
  ])('recognizes %j as %s', (lolfi, position) => {
    expect(watchedPositionOf(lolfi)).toBe(position);
  });

  it.each([
    { functionId: 'P', gradeId: 'I', juridictionId: 'CA  AGEN', juridictionTypeId: 'CA' },
    { functionId: 'AV', gradeId: 'I', juridictionId: 'CC  PARIS', juridictionTypeId: 'CC' },
    { functionId: 'VP', gradeId: 'I', juridictionId: 'TJ  AGEN', juridictionTypeId: 'TJ' },
    { functionId: 'PR', gradeId: 'I', juridictionId: 'TPI NOUMEA', juridictionTypeId: 'TPI' },
    {
      functionId: 'PR',
      gradeId: 'I',
      juridictionId: 'TSA SAINT PIERRE ET MIQUELON',
      juridictionTypeId: 'TSA',
    },
  ])('leaves out %j, which no table lists', (lolfi) => {
    expect(watchedPositionOf(lolfi)).toBeNull();
  });
});
