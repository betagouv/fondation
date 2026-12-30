import { watchedPosteOf } from './watched-poste';

describe('watchedPosteOf', () => {
  it.each([
    [
      { fonctionId: 'PP', gradeId: 'HH', juridictionId: 'CA  AGEN', juridictionTypeId: 'CA' },
      'PREMIER_PRESIDENT_COUR_D_APPEL',
    ],
    [
      { fonctionId: 'ACC', gradeId: 'II', juridictionId: 'CC  PARIS', juridictionTypeId: 'CC' },
      'AUDITEUR_PREMIER_GRADE',
    ],
    [
      { fonctionId: 'PP', gradeId: 'HH', juridictionId: 'CC  PARIS', juridictionTypeId: 'CC' },
      'PREMIER_PRESIDENT',
    ],
    [
      { fonctionId: 'P', gradeId: 'I', juridictionId: 'TJ  AGEN', juridictionTypeId: 'TJ' },
      'PRESIDENT_TRIBUNAL_JUDICIAIRE',
    ],
    [
      { fonctionId: 'P', gradeId: 'I', juridictionId: 'TPI NOUMEA', juridictionTypeId: 'TPI' },
      'PRESIDENT_TRIBUNAL_JUDICIAIRE',
    ],
    [
      {
        fonctionId: 'P',
        gradeId: 'I',
        juridictionId: 'TSA SAINT PIERRE ET MIQUELON',
        juridictionTypeId: 'TSA',
      },
      'PREMIER_PRESIDENT_COUR_D_APPEL',
    ],
  ])('recognizes %j as %s', (lolfi, poste) => {
    expect(watchedPosteOf(lolfi)).toBe(poste);
  });

  it.each([
    { fonctionId: 'P', gradeId: 'I', juridictionId: 'CA  AGEN', juridictionTypeId: 'CA' },
    { fonctionId: 'AV', gradeId: 'I', juridictionId: 'CC  PARIS', juridictionTypeId: 'CC' },
    { fonctionId: 'VP', gradeId: 'I', juridictionId: 'TJ  AGEN', juridictionTypeId: 'TJ' },
    { fonctionId: 'PR', gradeId: 'I', juridictionId: 'TPI NOUMEA', juridictionTypeId: 'TPI' },
    {
      fonctionId: 'PR',
      gradeId: 'I',
      juridictionId: 'TSA SAINT PIERRE ET MIQUELON',
      juridictionTypeId: 'TSA',
    },
  ])('leaves out %j, which no table lists', (lolfi) => {
    expect(watchedPosteOf(lolfi)).toBeNull();
  });
});
