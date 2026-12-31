import { DateOnly } from '../../../utils/date-only';

import type { WatchedPoste } from './poste-alert';
import {
  courDeCassationVacancesOf,
  type DeclaredVacance,
  hasLapsed,
  juridictionVacancesOf,
  MissingReasonDetail,
  NoDeclaredVacance,
  UnknownVacanceAttachment,
  VacancePoste,
  VacancePosteDeclared,
  VacancePosteWithdrawn,
  type WithdrawalEffect,
  withdrawalEffectOf,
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

const ofPresident: DeclaredVacance = {
  activeHeadIds: ['president'],
  juridictionId: 'TJ  AGEN',
  magistratId: 'president',
  posteId: 7,
  startDate: new DateOnly(2027, 3, 1),
  watched: 'PRESIDENT_TRIBUNAL_JUDICIAIRE',
};
const ofPremierPresident: DeclaredVacance = {
  ...ofPresident,
  juridictionId: 'CC  PARIS',
  watched: 'PREMIER_PRESIDENT',
};
const ofConseiller: DeclaredVacance = {
  ...ofPremierPresident,
  magistratId: 'conseiller',
  watched: 'CONSEILLER',
};

describe('hasLapsed', () => {
  it.each<[string, DeclaredVacance]>([
    ['the president in poste, on whichever poste of the juridiction', ofPresident],
    ['a president who left without successor', { ...ofPresident, activeHeadIds: [] }],
    ['a president in poste beside a second one', { ...ofPresident, activeHeadIds: ['second', 'president'] }],
    ['the premier président of the Cour de cassation in poste', ofPremierPresident],
    [
      'a premier président of the Cour de cassation who left without successor',
      { ...ofPremierPresident, activeHeadIds: [] },
    ],
    // LOLFI does not tell who replaces whom on a shared poste
    ['a conseiller of the Cour de cassation, whoever holds the poste', ofConseiller],
  ])('keeps the vacance of %s', (_, vacance) => {
    expect(hasLapsed(vacance)).toBe(false);
  });

  it.each<[string, DeclaredVacance]>([
    ['a president once another heads the juridiction', { ...ofPresident, activeHeadIds: ['successor'] }],
    [
      'a premier président of the Cour de cassation once another replaced them',
      { ...ofPremierPresident, activeHeadIds: ['successor'] },
    ],
    [
      'a juridiction the veille des postes no longer follows',
      { ...ofPresident, activeHeadIds: [], watched: null },
    ],
    ['a poste of the Cour de cassation no table lists any more', { ...ofConseiller, watched: null }],
  ])('lets go the vacance of %s', (_, vacance) => {
    expect(hasLapsed(vacance)).toBe(true);
  });
});

describe('withdrawalEffectOf', () => {
  it.each<['CURRENT' | 'FORMER', WatchedPoste, WithdrawalEffect]>([
    ['CURRENT', 'PRESIDENT_TRIBUNAL_JUDICIAIRE', 'STATUS_RECOMPUTED'],
    ['CURRENT', 'CONSEILLER', 'STATUS_RECOMPUTED'],
    ['FORMER', 'PRESIDENT_TRIBUNAL_JUDICIAIRE', 'JURIDICTION_VACATED'],
    ['FORMER', 'CONSEILLER', 'MAGISTRAT_REMOVED'],
    ['FORMER', 'PREMIER_PRESIDENT', 'MAGISTRAT_REMOVED'],
  ])('tells for the %s magistrat of the poste %s: %s', (magistratTenure, watched, effect) => {
    expect(withdrawalEffectOf({ magistratTenure, watched })).toBe(effect);
  });
});

describe('courDeCassationVacancesOf', () => {
  it('keeps every vacance of the Cour de cassation that has not lapsed', () => {
    const ofAnother = { ...ofConseiller, magistratId: 'another' };
    const lapsed = { ...ofPremierPresident, activeHeadIds: ['successor'] };

    expect(courDeCassationVacancesOf([ofPresident, ofConseiller, ofAnother, lapsed])).toEqual([
      ofConseiller,
      ofAnother,
    ]);
  });
});

describe('juridictionVacancesOf', () => {
  const later = new DateOnly(2027, 9, 1);

  it('leaves out the lapsed vacances and those of the Cour de cassation', () => {
    const lapsed = { ...ofPresident, activeHeadIds: ['successor'] };

    expect(juridictionVacancesOf([lapsed, ofConseiller, ofPremierPresident])).toEqual([]);
  });

  it('keeps the one of each president in poste of the same juridiction', () => {
    const ofPresidents = ['president', 'second'].map((magistratId) => ({
      ...ofPresident,
      activeHeadIds: ['president', 'second'],
      magistratId,
    }));

    expect(juridictionVacancesOf(ofPresidents)).toEqual(ofPresidents);
  });

  it('keeps the latest one that the former presidents of a juridiction left', () => {
    const ofFormer = { ...ofPresident, activeHeadIds: [] };
    const ofLatest = { ...ofFormer, magistratId: 'second', startDate: later };
    const elsewhere = { ...ofFormer, juridictionId: 'TJ  AUCH' };

    expect(juridictionVacancesOf([ofFormer, ofLatest, elsewhere])).toEqual([ofLatest, elsewhere]);
    expect(juridictionVacancesOf([ofLatest, ofFormer])).toEqual([ofLatest]);
  });

  it('keeps the latest one of a president on two fonctions of their juridiction', () => {
    const ofLatest = { ...ofPresident, posteId: 8, startDate: later };

    expect(juridictionVacancesOf([ofPresident, ofLatest])).toEqual([ofLatest]);
  });

  it('keeps the first one read of those that share their date, so a table never changes its mind', () => {
    const ofFormer = { ...ofPresident, activeHeadIds: [] };
    const ofSecond = { ...ofFormer, magistratId: 'second' };

    expect(juridictionVacancesOf([ofFormer, ofSecond])).toEqual([ofFormer]);
    expect(juridictionVacancesOf([ofSecond, ofFormer])).toEqual([ofSecond]);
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
