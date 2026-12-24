import { DateOnly } from '../../../../utils/date-only';

import {
  EmptyPresentationPlanMemberList,
  JusticePresentationPlan,
  JusticePresentationPlanOrdreDuJourRemoved,
  JusticePresentationPlanAlreadyValidated,
  JusticePresentationPlanDeleted,
  JusticePresentationPlanNotPresented,
  JusticePresentationPlanUpdated,
  UnknownPresentationPlanPresidentDeSeance,
  type CreateJusticePresentationPlanCommand,
  type UpdateJusticePresentationPlanCommand,
} from './justice-presentation-plan';
import { JusticePresentationPlanContent } from './justice-presentation-plan-content';
import { JusticePresentationPlanSettings } from './justice-presentation-plan-settings';

describe('JusticePresentationPlan', () => {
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
      justiceContactId: 'contact-1',
      members: [
        { id: presidentDeSeance.id, isAbsent: false },
        { id: 'member-1', isAbsent: false },
      ],
      ordresDuJour: [
        {
          comment: null,
          formation: 'PARQUET',
          id: 'ordreDuJour-1',
          presentationPlan: null,
          session: { id: 'session-1', name: 'Session' },
        },
      ],
      presidentDeSeance,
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
    } satisfies CreateJusticePresentationPlanCommand;

    it('should refuse a notice where no member other than the président de séance is present', () => {
      expect(() =>
        JusticePresentationPlan.create({
          ...command,
          members: [
            { id: presidentDeSeance.id, isAbsent: false },
            { id: 'member-1', isAbsent: true },
          ],
        }),
      ).toThrow(EmptyPresentationPlanMemberList);
    });

    it('should refuse a président de séance who holds no presidence', () => {
      expect(() =>
        JusticePresentationPlan.create({
          ...command,
          presidentDeSeance: {
            ...presidentDeSeance,
            fonctionAuCsm: 'SECRETAIRE_GENERAL',
            role: 'MEMBRE_COMMUN',
          },
        }),
      ).toThrow(UnknownPresentationPlanPresidentDeSeance);
    });
  });

  describe('removeOrdresDuJour', () => {
    const removal = { removerId: 'user-1', takenByPlanId: 'plan-2' };

    it('should give up the ordres du jour another notice takes', () => {
      const plan = aDraft({ ordreDuJourIds: ['ordreDuJour-1', 'ordreDuJour-2', 'ordreDuJour-3'] });

      plan.removeOrdresDuJour({ ...removal, ordreDuJourIds: ['ordreDuJour-1', 'ordreDuJour-3'] });

      expect(plan.messages).toEqual([
        new JusticePresentationPlanOrdreDuJourRemoved(plan.id, 'ordreDuJour-1', 'plan-2', 'user-1'),
        new JusticePresentationPlanOrdreDuJourRemoved(plan.id, 'ordreDuJour-3', 'plan-2', 'user-1'),
      ]);
    });

    it('should disappear once it has no ordre du jour left', () => {
      const plan = aDraft({ ordreDuJourIds: ['ordreDuJour-1', 'ordreDuJour-2'] });

      plan.removeOrdresDuJour({ ...removal, ordreDuJourIds: ['ordreDuJour-1', 'ordreDuJour-2'] });

      expect(plan.messages).toEqual([new JusticePresentationPlanDeleted(plan.id)]);
    });

    it('should keep the ordres du jour it does not share', () => {
      const plan = aDraft({ ordreDuJourIds: ['ordreDuJour-1'] });

      plan.removeOrdresDuJour({ ...removal, ordreDuJourIds: ['ordreDuJour-2'] });

      expect(plan.messages).toEqual([]);
    });

    it('should not give up the ordres du jour of a validated notice', () => {
      const plan = aDraft({ isValidated: true, ordreDuJourIds: ['ordreDuJour-1', 'ordreDuJour-2'] });

      expect(() => plan.removeOrdresDuJour({ ...removal, ordreDuJourIds: ['ordreDuJour-1'] })).toThrow(
        JusticePresentationPlanAlreadyValidated,
      );
    });
  });

  describe('update', () => {
    const presidentDeSeance = aUser({ fonctionAuCsm: 'PRESIDENT_SIEGE', id: 'presidentDeSeance-1' });
    const secretaireDeSeance = aUser({
      fonctionAuCsm: 'SECRETAIRE_GENERAL_ADJOINT',
      id: 'secretaireDeSeance-1',
      role: 'SECRETARIAT_GENERAL',
    });
    const command: UpdateJusticePresentationPlanCommand = {
      authorId: 'user-1',
      date: new DateOnly(2026, 2, 10),
      hasRenunciation: true,
      justiceContactId: '12',
      members: [
        { id: 'presidentDeSeance-1', isAbsent: false },
        { id: 'member-1', isAbsent: false },
        { id: 'member-2', isAbsent: true },
      ],
      ordresDuJour: [
        {
          comment: ' hors délai ',
          formation: 'SIEGE',
          id: 'ordreDuJour-1',
          presentationPlan: { id: 'plan-1' },
          session: { id: 'session-1', name: 'T1' },
        },
      ],
      presidentDeSeance,
      secretaireDeSeance,
      time: { hours: 9, minutes: 30, seconds: 0 },
    };
    it('should stay as it is when saved unchanged', () => {
      const plan = aDraft({ isValidated: true, ordreDuJourIds: ['ordreDuJour-1'] });

      plan.update(command);

      expect(plan.messages).toEqual([]);
    });

    it.each<[string, Partial<UpdateJusticePresentationPlanCommand>]>([
      [
        'an absence',
        {
          members: [
            { id: 'member-1', isAbsent: false },
            { id: 'member-2', isAbsent: false },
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
      const plan = aDraft({ ordreDuJourIds: ['ordreDuJour-1'] });

      plan.update({ ...command, ...change });

      expect(plan.messages.map((m) => m.constructor)).toEqual([JusticePresentationPlanUpdated]);
    });

    it('should keep a recorded member who is no longer offered, with the recorded absence', () => {
      const plan = aDraft({ isValidated: true, ordreDuJourIds: ['ordreDuJour-1'] });

      plan.update({
        ...command,
        members: [
          { id: 'presidentDeSeance-1', isAbsent: false },
          { id: 'member-1', isAbsent: false },
        ],
      });

      expect(plan.messages).toEqual([]);
    });

    it('should be written again when outdated, even unchanged', () => {
      const plan = aDraft({ ordreDuJourIds: ['ordreDuJour-1'], outdated: true });

      plan.update(command);

      expect(plan.messages.map((m) => m.constructor)).toEqual([JusticePresentationPlanUpdated]);
    });
  });

  it('should name the président de séance and the members it recorded, for them to stay offered', () => {
    expect(aDraft({ ordreDuJourIds: ['ordreDuJour-1'] }).recordedMemberIds).toEqual([
      'presidentDeSeance-1',
      'member-1',
      'member-2',
    ]);
  });

  describe('unPresent', () => {
    it('should refuse to unpresent a notice not presented', () => {
      const plan = aDraft({ isValidated: true, ordreDuJourIds: ['ordreDuJour-1'] });

      expect(() => plan.unPresent()).toThrow(JusticePresentationPlanNotPresented);
    });
  });
});

const STORED_SETTINGS = JusticePresentationPlanSettings.from({
  date: new DateOnly(2026, 2, 10),
  hasRenunciation: true,
  justiceContactId: '12',
  members: [
    { id: 'member-1', isAbsent: false },
    { id: 'member-2', isAbsent: true },
  ],
  ordresDuJour: [{ comment: 'hors délai', id: 'ordreDuJour-1' }],
  presidentDeSeanceId: 'presidentDeSeance-1',
  secretaireDeSeanceId: 'secretaireDeSeance-1',
  time: { hours: 9, minutes: 30, seconds: 0 },
});

function aDraft(props: { isValidated?: boolean; ordreDuJourIds: readonly string[]; outdated?: boolean }) {
  return JusticePresentationPlan.from({
    content: JusticePresentationPlanContent.from([]),
    formation: 'SIEGE',
    id: 'plan-1',
    isPresented: false,
    isValidated: props.isValidated ?? false,
    ordreDuJourIds: props.ordreDuJourIds,
    outdated: props.outdated ?? false,
    settings: STORED_SETTINGS,
    startTime: { hours: 9, minutes: 0, seconds: 0 },
  });
}

function aUser(
  props: Partial<UpdateJusticePresentationPlanCommand['presidentDeSeance']>,
): UpdateJusticePresentationPlanCommand['presidentDeSeance'] {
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
