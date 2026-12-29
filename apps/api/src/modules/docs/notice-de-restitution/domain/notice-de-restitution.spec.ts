import { DateOnly } from '../../../../utils/date-only';

import {
  EmptyNoticeDeRestitutionMembreList,
  NoticeDeRestitution,
  NoticeDeRestitutionOrdreDuJourRemoved,
  NoticeDeRestitutionAlreadyValidated,
  NoticeDeRestitutionDeleted,
  NoticeDeRestitutionNotRestituee,
  NoticeDeRestitutionUpdated,
  UnknownNoticeDeRestitutionPresidentDeSeance,
  type CreateNoticeDeRestitutionCommand,
  type UpdateNoticeDeRestitutionCommand,
} from './notice-de-restitution';
import { NoticeDeRestitutionContent } from './notice-de-restitution-content';
import { NoticeDeRestitutionSettings } from './notice-de-restitution-settings';

describe('NoticeDeRestitution', () => {
  describe('create', () => {
    const presidentDeSeance = {
      firstName: 'Marie',
      fonctionAuCsm: 'PRESIDENT_PARQUET',
      gender: 'FEMALE',
      id: 'presidentDeSeance-1',
      lastName: 'Curie',
      role: 'MEMBRE_DU_PARQUET',
      titre: null,
    } as const;
    const command = {
      authorId: 'user-1',
      date: DateOnly.fromJson({ day: 10, month: 2, year: 2026 }),
      hasRenunciation: false,
      membres: [
        { id: presidentDeSeance.id, isAbsent: false },
        { id: 'membre-1', isAbsent: false },
      ],
      ordresDuJour: [
        {
          comment: null,
          formation: 'PARQUET',
          id: 'ordreDuJour-1',
          noticeDeRestitution: null,
          session: { id: 'session-1', name: 'Session' },
        },
      ],
      presidentDeSeance,
      representantDsjId: 'representant-1',
      secretaireDeSeance: {
        firstName: 'Louis',
        fonctionAuCsm: 'SECRETAIRE_GENERAL',
        gender: 'MALE',
        id: 'secretaireDeSeance-1',
        lastName: 'Pasteur',
        role: 'SECRETARIAT_GENERAL',
        titre: null,
      },
      time: { hours: 9, minutes: 30, seconds: 0 },
    } satisfies CreateNoticeDeRestitutionCommand;

    it('should refuse a notice where no membre other than the président de séance is present', () => {
      expect(() =>
        NoticeDeRestitution.create({
          ...command,
          membres: [
            { id: presidentDeSeance.id, isAbsent: false },
            { id: 'membre-1', isAbsent: true },
          ],
        }),
      ).toThrow(EmptyNoticeDeRestitutionMembreList);
    });

    it('should refuse a président de séance who holds no presidence', () => {
      expect(() =>
        NoticeDeRestitution.create({
          ...command,
          presidentDeSeance: {
            ...presidentDeSeance,
            fonctionAuCsm: 'SECRETAIRE_GENERAL',
            role: 'MEMBRE_COMMUN',
          },
        }),
      ).toThrow(UnknownNoticeDeRestitutionPresidentDeSeance);
    });
  });

  describe('removeOrdresDuJour', () => {
    const removal = { removerId: 'user-1', takenByNoticeDeRestitutionId: 'notice-2' };

    it('should give up the ordres du jour another notice takes', () => {
      const noticeDeRestitution = aDraft({
        ordreDuJourIds: ['ordreDuJour-1', 'ordreDuJour-2', 'ordreDuJour-3'],
      });

      noticeDeRestitution.removeOrdresDuJour({
        ...removal,
        ordreDuJourIds: ['ordreDuJour-1', 'ordreDuJour-3'],
      });

      expect(noticeDeRestitution.messages).toEqual([
        new NoticeDeRestitutionOrdreDuJourRemoved(
          noticeDeRestitution.id,
          'ordreDuJour-1',
          'notice-2',
          'user-1',
        ),
        new NoticeDeRestitutionOrdreDuJourRemoved(
          noticeDeRestitution.id,
          'ordreDuJour-3',
          'notice-2',
          'user-1',
        ),
      ]);
    });

    it('should disappear once it has no ordre du jour left', () => {
      const noticeDeRestitution = aDraft({ ordreDuJourIds: ['ordreDuJour-1', 'ordreDuJour-2'] });

      noticeDeRestitution.removeOrdresDuJour({
        ...removal,
        ordreDuJourIds: ['ordreDuJour-1', 'ordreDuJour-2'],
      });

      expect(noticeDeRestitution.messages).toEqual([new NoticeDeRestitutionDeleted(noticeDeRestitution.id)]);
    });

    it('should keep the ordres du jour it does not share', () => {
      const noticeDeRestitution = aDraft({ ordreDuJourIds: ['ordreDuJour-1'] });

      noticeDeRestitution.removeOrdresDuJour({ ...removal, ordreDuJourIds: ['ordreDuJour-2'] });

      expect(noticeDeRestitution.messages).toEqual([]);
    });

    it('should not give up the ordres du jour of a validated notice', () => {
      const noticeDeRestitution = aDraft({
        isValidated: true,
        ordreDuJourIds: ['ordreDuJour-1', 'ordreDuJour-2'],
      });

      expect(() =>
        noticeDeRestitution.removeOrdresDuJour({ ...removal, ordreDuJourIds: ['ordreDuJour-1'] }),
      ).toThrow(NoticeDeRestitutionAlreadyValidated);
    });
  });

  describe('update', () => {
    const presidentDeSeance = aUser({ fonctionAuCsm: 'PRESIDENT_SIEGE', id: 'presidentDeSeance-1' });
    const secretaireDeSeance = aUser({
      fonctionAuCsm: 'SECRETAIRE_GENERAL_ADJOINT',
      id: 'secretaireDeSeance-1',
      role: 'SECRETARIAT_GENERAL',
    });
    const command: UpdateNoticeDeRestitutionCommand = {
      authorId: 'user-1',
      date: new DateOnly(2026, 2, 10),
      hasRenunciation: true,
      membres: [
        { id: 'presidentDeSeance-1', isAbsent: false },
        { id: 'membre-1', isAbsent: false },
        { id: 'membre-2', isAbsent: true },
      ],
      ordresDuJour: [
        {
          comment: ' hors délai ',
          formation: 'SIEGE',
          id: 'ordreDuJour-1',
          noticeDeRestitution: { id: 'notice-1' },
          session: { id: 'session-1', name: 'T1' },
        },
      ],
      presidentDeSeance,
      representantDsjId: '12',
      secretaireDeSeance,
      time: { hours: 9, minutes: 30, seconds: 0 },
    };
    it('should stay as it is when saved unchanged', () => {
      const noticeDeRestitution = aDraft({ isValidated: true, ordreDuJourIds: ['ordreDuJour-1'] });

      noticeDeRestitution.update(command);

      expect(noticeDeRestitution.messages).toEqual([]);
    });

    it.each<[string, Partial<UpdateNoticeDeRestitutionCommand>]>([
      [
        'an absence',
        {
          membres: [
            { id: 'membre-1', isAbsent: false },
            { id: 'membre-2', isAbsent: false },
          ],
        },
      ],
      [
        'an ordre du jour comment',
        { ordresDuJour: [{ ...command.ordresDuJour[0]!, comment: 'dans les délais' }] },
      ],
      ['the date', { date: new DateOnly(2026, 2, 11) }],
      ['the time', { time: { hours: 10, minutes: 30, seconds: 0 } }],
    ])('should be written again when %s changes', (_, change) => {
      const noticeDeRestitution = aDraft({ ordreDuJourIds: ['ordreDuJour-1'] });

      noticeDeRestitution.update({ ...command, ...change });

      expect(noticeDeRestitution.messages.map((m) => m.constructor)).toEqual([NoticeDeRestitutionUpdated]);
    });

    it('should keep a recorded membre who is no longer offered, with the recorded absence', () => {
      const noticeDeRestitution = aDraft({ isValidated: true, ordreDuJourIds: ['ordreDuJour-1'] });

      noticeDeRestitution.update({
        ...command,
        membres: [
          { id: 'presidentDeSeance-1', isAbsent: false },
          { id: 'membre-1', isAbsent: false },
        ],
      });

      expect(noticeDeRestitution.messages).toEqual([]);
    });

    it('should be written again when outdated, even unchanged', () => {
      const noticeDeRestitution = aDraft({ ordreDuJourIds: ['ordreDuJour-1'], outdated: true });

      noticeDeRestitution.update(command);

      expect(noticeDeRestitution.messages.map((m) => m.constructor)).toEqual([NoticeDeRestitutionUpdated]);
    });
  });

  it('should name the président de séance and the membres it recorded, for them to stay offered', () => {
    expect(aDraft({ ordreDuJourIds: ['ordreDuJour-1'] }).recordedMembreIds).toEqual([
      'presidentDeSeance-1',
      'membre-1',
      'membre-2',
    ]);
  });

  describe('cancelRestitution', () => {
    it('should refuse to cancel the restitution of a notice not restituée', () => {
      const noticeDeRestitution = aDraft({ isValidated: true, ordreDuJourIds: ['ordreDuJour-1'] });

      expect(() => noticeDeRestitution.cancelRestitution()).toThrow(NoticeDeRestitutionNotRestituee);
    });
  });
});

const STORED_SETTINGS = NoticeDeRestitutionSettings.from({
  date: new DateOnly(2026, 2, 10),
  hasRenunciation: true,
  membres: [
    { id: 'membre-1', isAbsent: false },
    { id: 'membre-2', isAbsent: true },
  ],
  ordresDuJour: [{ comment: 'hors délai', id: 'ordreDuJour-1' }],
  presidentDeSeanceId: 'presidentDeSeance-1',
  representantDsjId: '12',
  secretaireDeSeanceId: 'secretaireDeSeance-1',
  time: { hours: 9, minutes: 30, seconds: 0 },
});

function aDraft(props: { isValidated?: boolean; ordreDuJourIds: readonly string[]; outdated?: boolean }) {
  return NoticeDeRestitution.from({
    content: NoticeDeRestitutionContent.from([]),
    formation: 'SIEGE',
    hasRestitution: false,
    id: 'notice-1',
    isValidated: props.isValidated ?? false,
    ordreDuJourIds: props.ordreDuJourIds,
    outdated: props.outdated ?? false,
    settings: STORED_SETTINGS,
    startTime: { hours: 9, minutes: 0, seconds: 0 },
  });
}

function aUser(
  props: Partial<UpdateNoticeDeRestitutionCommand['presidentDeSeance']>,
): UpdateNoticeDeRestitutionCommand['presidentDeSeance'] {
  return {
    firstName: 'Jeanne',
    fonctionAuCsm: null,
    gender: 'FEMALE',
    id: 'user-1',
    lastName: 'Dupont',
    role: 'MEMBRE_DU_SIEGE',
    titre: null,
    ...props,
  };
}
