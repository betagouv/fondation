import { DateOnly } from '../../../utils/date-only';

import type { WatchedPosition } from './position-alert';
import {
  courtOfCassationVacanciesOf,
  courtVacanciesOf,
  type DeclaredVacancy,
  hasLapsed,
  MissingReasonDetail,
  NoDeclaredVacancy,
  PositionVacancy,
  PositionVacancyDeclared,
  PositionVacancyWithdrawn,
  UnknownVacancyAttachment,
  type WithdrawalEffect,
  withdrawalEffectOf,
} from './position-vacancy';

const declaration = {
  authorId: 'author',
  fileIds: [],
  reasonDetail: null,
  startDate: new DateOnly(2027, 3, 1),
};

function vacancy(attachmentIds: readonly string[] | null) {
  return PositionVacancy.from({ attachmentIds, magistratId: 'magistrat', positionId: 7 });
}

const ofPresident: DeclaredVacancy = {
  activeHeadIds: ['president'],
  courtId: 'TJ  AGEN',
  magistratId: 'president',
  positionId: 7,
  startDate: new DateOnly(2027, 3, 1),
  watched: 'JUDICIAL_COURT_PRESIDENT',
};
const ofFirstPresident: DeclaredVacancy = {
  ...ofPresident,
  courtId: 'CC  PARIS',
  watched: 'FIRST_PRESIDENT',
};
const ofCounsellor: DeclaredVacancy = {
  ...ofFirstPresident,
  magistratId: 'counsellor',
  watched: 'COUNSELLOR',
};

describe('hasLapsed', () => {
  it.each<[string, DeclaredVacancy]>([
    ['the president in post, on whichever position of the court', ofPresident],
    ['a president who left without successor', { ...ofPresident, activeHeadIds: [] }],
    ['a president in post beside a second one', { ...ofPresident, activeHeadIds: ['second', 'president'] }],
    ['the first president of the Cour de cassation in post', ofFirstPresident],
    [
      'a first president of the Cour de cassation who left without successor',
      { ...ofFirstPresident, activeHeadIds: [] },
    ],
    // LOLFI does not tell who replaces whom on a shared position
    ['a counsellor of the Cour de cassation, whoever holds the position', ofCounsellor],
  ])('keeps the vacancy of %s', (_, vacancy) => {
    expect(hasLapsed(vacancy)).toBe(false);
  });

  it.each<[string, DeclaredVacancy]>([
    ['a president once another heads the court', { ...ofPresident, activeHeadIds: ['successor'] }],
    [
      'a first president of the Cour de cassation once another replaced them',
      { ...ofFirstPresident, activeHeadIds: ['successor'] },
    ],
    ['a court the veille no longer follows', { ...ofPresident, activeHeadIds: [], watched: null }],
    ['a position of the Cour de cassation no table lists any more', { ...ofCounsellor, watched: null }],
  ])('lets go the vacancy of %s', (_, vacancy) => {
    expect(hasLapsed(vacancy)).toBe(true);
  });
});

describe('withdrawalEffectOf', () => {
  it.each<['CURRENT' | 'FORMER', WatchedPosition, WithdrawalEffect]>([
    ['CURRENT', 'JUDICIAL_COURT_PRESIDENT', 'STATUS_RECOMPUTED'],
    ['CURRENT', 'COUNSELLOR', 'STATUS_RECOMPUTED'],
    ['FORMER', 'JUDICIAL_COURT_PRESIDENT', 'COURT_VACATED'],
    ['FORMER', 'COUNSELLOR', 'HOLDER_REMOVED'],
    ['FORMER', 'FIRST_PRESIDENT', 'HOLDER_REMOVED'],
  ])('tells for the %s holder of the position %s: %s', (holderStatus, watched, effect) => {
    expect(withdrawalEffectOf({ holderStatus, watched })).toBe(effect);
  });
});

describe('courtOfCassationVacanciesOf', () => {
  it('keeps every vacancy of the Cour de cassation that has not lapsed', () => {
    const ofAnother = { ...ofCounsellor, magistratId: 'another' };
    const lapsed = { ...ofFirstPresident, activeHeadIds: ['successor'] };

    expect(courtOfCassationVacanciesOf([ofPresident, ofCounsellor, ofAnother, lapsed])).toEqual([
      ofCounsellor,
      ofAnother,
    ]);
  });
});

describe('courtVacanciesOf', () => {
  const later = new DateOnly(2027, 9, 1);

  it('leaves out the lapsed vacancies and those of the Cour de cassation', () => {
    const lapsed = { ...ofPresident, activeHeadIds: ['successor'] };

    expect(courtVacanciesOf([lapsed, ofCounsellor, ofFirstPresident])).toEqual([]);
  });

  it('keeps the one of each president in post of the same court', () => {
    const ofPresidents = ['president', 'second'].map((magistratId) => ({
      ...ofPresident,
      activeHeadIds: ['president', 'second'],
      magistratId,
    }));

    expect(courtVacanciesOf(ofPresidents)).toEqual(ofPresidents);
  });

  it('keeps the latest one that the former presidents of a court left', () => {
    const ofFormer = { ...ofPresident, activeHeadIds: [] };
    const ofLatest = { ...ofFormer, magistratId: 'second', startDate: later };
    const elsewhere = { ...ofFormer, courtId: 'TJ  AUCH' };

    expect(courtVacanciesOf([ofFormer, ofLatest, elsewhere])).toEqual([ofLatest, elsewhere]);
    expect(courtVacanciesOf([ofLatest, ofFormer])).toEqual([ofLatest]);
  });

  it('keeps the latest one of a president on two positions of their court', () => {
    const ofLatest = { ...ofPresident, positionId: 8, startDate: later };

    expect(courtVacanciesOf([ofPresident, ofLatest])).toEqual([ofLatest]);
  });

  it('keeps the first one read of those that share their date, so a table never changes its mind', () => {
    const ofFormer = { ...ofPresident, activeHeadIds: [] };
    const ofSecond = { ...ofFormer, magistratId: 'second' };

    expect(courtVacanciesOf([ofFormer, ofSecond])).toEqual([ofFormer]);
    expect(courtVacanciesOf([ofSecond, ofFormer])).toEqual([ofSecond]);
  });
});

describe('PositionVacancy', () => {
  it('asks a detail for the reason "other"', () => {
    expect(() => vacancy(null).declare({ ...declaration, reason: 'OTHER', reasonDetail: '  ' })).toThrow(
      MissingReasonDetail,
    );
  });

  it('drops the detail of another reason than "other"', () => {
    const declared = vacancy(null);

    declared.declare({ ...declaration, reason: 'RETIREMENT', reasonDetail: 'à sa demande' });

    expect(declared.messages).toEqual([
      new PositionVacancyDeclared('author', [], 'magistrat', 7, 'RETIREMENT', null, declaration.startDate),
    ]);
  });

  it('only acts on its own attachments', () => {
    expect(() => vacancy(['file']).removeAttachment('other')).toThrow(UnknownVacancyAttachment);
  });

  it('withdraws a declared vacancy', () => {
    const declared = vacancy([]);

    declared.withdraw();

    expect(declared.messages).toEqual([new PositionVacancyWithdrawn('magistrat', 7)]);
  });

  it('withdraws nothing when no vacancy is declared', () => {
    expect(() => vacancy(null).withdraw()).toThrow(NoDeclaredVacancy);
  });
});
