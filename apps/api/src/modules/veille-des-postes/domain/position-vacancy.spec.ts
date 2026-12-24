import { DateOnly } from '../../../utils/date-only';

import {
  courtVacanciesOf,
  hasLapsed,
  hasLeftPosition,
  MissingReasonDetail,
  NoDeclaredVacancy,
  PositionVacancy,
  PositionVacancyDeclared,
  PositionVacancyWithdrawn,
  UnknownVacancyAttachment,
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

const held = { currentPositionId: '7', status: 'ACTIVE' };
const moved = { currentPositionId: '8', status: 'ACTIVE' };
const inactive = { currentPositionId: '7', status: 'INACTIVE' };
const ofPresident = {
  activeHeadIds: ['president'],
  courtId: 'TJ  AGEN',
  headsOpenCourt: true,
  magistrat: held,
  magistratId: 'president',
  positionId: 7,
  startDate: new DateOnly(2027, 3, 1),
};
const ofCounsellor = {
  ...ofPresident,
  activeHeadIds: [],
  courtId: 'CC  PARIS',
  headsOpenCourt: false,
  magistratId: 'counsellor',
};

describe('hasLapsed', () => {
  it.each([
    ['the president in post', ofPresident],
    [
      'a president gone inactive without successor',
      { ...ofPresident, activeHeadIds: [], magistrat: inactive },
    ],
    ['a president moved without successor', { ...ofPresident, activeHeadIds: [], magistrat: moved }],
    ['a president moved to another position of the same court', { ...ofPresident, magistrat: moved }],
    ['a president in post beside a second one', { ...ofPresident, activeHeadIds: ['second', 'president'] }],
    ['a counsellor of the Cour de cassation in post', ofCounsellor],
  ])('keeps the vacancy of %s', (_, vacancy) => {
    expect(hasLapsed(vacancy)).toBe(false);
  });

  it.each([
    [
      'a president gone inactive once another heads the court',
      { ...ofPresident, activeHeadIds: ['successor'], magistrat: inactive },
    ],
    [
      'a president moved once another heads the court',
      { ...ofPresident, activeHeadIds: ['successor'], magistrat: moved },
    ],
    ['a court the veille no longer follows', { ...ofPresident, activeHeadIds: [], headsOpenCourt: false }],
    ['a counsellor of the Cour de cassation gone inactive', { ...ofCounsellor, magistrat: inactive }],
    ['a counsellor of the Cour de cassation moved', { ...ofCounsellor, magistrat: moved }],
  ])('lets go the vacancy of %s', (_, vacancy) => {
    expect(hasLapsed(vacancy)).toBe(true);
  });
});

describe('courtVacanciesOf', () => {
  const later = new DateOnly(2027, 9, 1);

  it('leaves out the lapsed vacancies and those of the Cour de cassation', () => {
    const lapsed = { ...ofPresident, activeHeadIds: ['successor'], magistrat: moved };

    expect(courtVacanciesOf([lapsed, ofCounsellor])).toEqual([]);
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
    const ofFormer = { ...ofPresident, activeHeadIds: [], magistrat: moved };
    const ofLatest = { ...ofFormer, magistratId: 'second', startDate: later };
    const elsewhere = { ...ofFormer, courtId: 'TJ  AUCH' };

    expect(courtVacanciesOf([ofFormer, ofLatest, elsewhere])).toEqual([ofLatest, elsewhere]);
    expect(courtVacanciesOf([ofLatest, ofFormer])).toEqual([ofLatest]);
  });

  it('keeps the latest one of a president on two positions of their court', () => {
    const ofLatest = { ...ofPresident, positionId: 8, startDate: later };

    expect(courtVacanciesOf([ofPresident, ofLatest])).toEqual([ofLatest]);
  });
});

describe('hasLeftPosition', () => {
  it.each([
    [{ currentPositionId: '7', status: 'INACTIVE' }, true],
    [{ currentPositionId: '8', status: 'ACTIVE' }, true],
    [{ currentPositionId: '7', status: 'ACTIVE' }, false],
    [{ currentPositionId: '007', status: 'ACTIVE' }, false],
    [{ currentPositionId: ' 7', status: 'ACTIVE' }, false],
    [{ currentPositionId: null, status: 'ACTIVE' }, true],
    [{ currentPositionId: '', status: 'ACTIVE' }, true],
  ])('tells whether the magistrat %j has left the position 7: %s', (magistrat, left) => {
    expect(hasLeftPosition({ positionId: 7 }, magistrat)).toBe(left);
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
