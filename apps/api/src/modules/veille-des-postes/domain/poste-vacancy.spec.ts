import { DateOnly } from '../../../utils/date-only';

import {
  hasLapsed,
  MissingReasonDetail,
  NoDeclaredVacancy,
  PosteVacancy,
  PosteVacancyDeclared,
  PosteVacancyWithdrawn,
  UnknownVacancyAttachment,
} from './poste-vacancy';

const declaration = {
  authorId: 'author',
  fileIds: [],
  reasonDetail: null,
  startDate: new DateOnly(2027, 3, 1),
};

function vacancy(attachmentIds: readonly string[] | null) {
  return PosteVacancy.from({ attachmentIds, magistratId: 'magistrat', posteId: 7 });
}

describe('hasLapsed', () => {
  it.each([
    [{ currentPosteId: '7', status: 'INACTIVE' }, true],
    [{ currentPosteId: '8', status: 'ACTIVE' }, true],
    [{ currentPosteId: '7', status: 'ACTIVE' }, false],
    [{ currentPosteId: '007', status: 'ACTIVE' }, false],
    [{ currentPosteId: ' 7', status: 'ACTIVE' }, false],
    [{ currentPosteId: null, status: 'ACTIVE' }, true],
    [{ currentPosteId: '', status: 'ACTIVE' }, true],
  ])('tells whether a vacancy of a magistrat %j has lapsed: %s', (magistrat, lapsed) => {
    expect(hasLapsed({ posteId: 7 }, magistrat)).toBe(lapsed);
  });
});

describe('PosteVacancy', () => {
  it('asks a detail for the reason "other"', () => {
    expect(() => vacancy(null).declare({ ...declaration, reason: 'OTHER', reasonDetail: '  ' })).toThrow(
      MissingReasonDetail,
    );
  });

  it('drops the detail of another reason than "other"', () => {
    const declared = vacancy(null);

    declared.declare({ ...declaration, reason: 'RETIREMENT', reasonDetail: 'à sa demande' });

    expect(declared.messages).toEqual([
      new PosteVacancyDeclared('author', [], 'magistrat', 7, 'RETIREMENT', null, declaration.startDate),
    ]);
  });

  it('only acts on its own attachments', () => {
    expect(() => vacancy(['file']).removeAttachment('other')).toThrow(UnknownVacancyAttachment);
  });

  it('withdraws a declared vacancy', () => {
    const declared = vacancy([]);

    declared.withdraw();

    expect(declared.messages).toEqual([new PosteVacancyWithdrawn('magistrat', 7)]);
  });

  it('withdraws nothing when no vacancy is declared', () => {
    expect(() => vacancy(null).withdraw()).toThrow(NoDeclaredVacancy);
  });
});
