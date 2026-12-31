import { DateOnly } from '../../../utils/date-only';

import {
  hasLapsed,
  MissingReasonDetail,
  NoDeclaredVacance,
  UnknownVacanceAttachment,
  VacancePoste,
  VacancePosteDeclared,
  VacancePosteWithdrawn,
} from './vacance-poste';

const declaration = {
  authorId: 'author',
  fileIds: [],
  reasonDetail: null,
  startDate: new DateOnly(2027, 3, 1),
};

function vacance(attachmentIds: readonly string[] | null) {
  return VacancePoste.from({ attachmentIds, magistratId: 'magistrat', posteId: 7 });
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
  ])('tells whether a vacance of a magistrat %j has lapsed: %s', (magistrat, lapsed) => {
    expect(hasLapsed({ posteId: 7 }, magistrat)).toBe(lapsed);
  });
});

describe('VacancePoste', () => {
  it('asks a detail for the reason "other"', () => {
    expect(() => vacance(null).declare({ ...declaration, reason: 'AUTRE', reasonDetail: '  ' })).toThrow(
      MissingReasonDetail,
    );
  });

  it('drops the detail of another reason than "other"', () => {
    const declared = vacance(null);

    declared.declare({ ...declaration, reason: 'RETRAITE', reasonDetail: 'à sa demande' });

    expect(declared.messages).toEqual([
      new VacancePosteDeclared('author', [], 'magistrat', 7, 'RETRAITE', null, declaration.startDate),
    ]);
  });

  it('only acts on its own attachments', () => {
    expect(() => vacance(['file']).removeAttachment('other')).toThrow(UnknownVacanceAttachment);
  });

  it('withdraws a declared vacance', () => {
    const declared = vacance([]);

    declared.withdraw();

    expect(declared.messages).toEqual([new VacancePosteWithdrawn('magistrat', 7)]);
  });

  it('withdraws nothing when no vacance is declared', () => {
    expect(() => vacance(null).withdraw()).toThrow(NoDeclaredVacance);
  });
});
