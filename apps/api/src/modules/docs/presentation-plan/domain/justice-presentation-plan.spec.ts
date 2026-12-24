import { DateOnly } from '../../../../utils/date-only';

import {
  EmptyPresentationPlanMemberList,
  JusticePresentationPlan,
  JusticePresentationPlanOrdreDuJourRemoved,
  JusticePresentationPlanAlreadyValidated,
  JusticePresentationPlanDeleted,
  JusticePresentationPlanNotPresented,
  JusticePresentationPlanUpdated,
  type UpdateJusticePresentationPlanCommand,
} from './justice-presentation-plan';
import { JusticePresentationPlanContent } from './justice-presentation-plan-content';
import { JusticePresentationPlanSettings } from './justice-presentation-plan-settings';

describe('JusticePresentationPlan', () => {
  describe('create', () => {
    it('should refuse a notice where no member other than the chairman is present', () => {
      const chairman = {
        displayTitle: null,
        duty: 'PRESIDENT',
        firstName: 'Marie',
        gender: 'FEMALE',
        id: 'chairman-1',
        lastName: 'Curie',
        role: 'MEMBRE_DU_PARQUET',
        title: 'PRESIDENT_PARQUET',
      } as const;
      const secretary = {
        displayTitle: null,
        duty: 'SECRETARY',
        firstName: 'Louis',
        gender: 'MALE',
        id: 'secretary-1',
        lastName: 'Pasteur',
        role: 'ADJOINT_SECRETAIRE_GENERAL',
        title: 'FIRST_SECRETARY',
      } as const;

      expect(() =>
        JusticePresentationPlan.create({
          ordresDuJour: [
            {
              comment: null,
              formation: 'PARQUET',
              id: 'ordreDuJour-1',
              presentationPlan: null,
              session: { id: 'session-1', name: 'Session' },
            },
          ],
          authorId: 'user-1',
          chairman,
          date: DateOnly.fromJson({ day: 10, month: 2, year: 2026 }),
          hasRenunciation: false,
          justiceContactId: 'contact-1',
          members: [
            { id: chairman.id, isAbsent: false },
            { id: 'member-1', isAbsent: true },
          ],
          secretary,
          time: { hours: 9, minutes: 30, seconds: 0 },
        }),
      ).toThrow(EmptyPresentationPlanMemberList);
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
      const plan = aDraft({ ordreDuJourIds: ['ordreDuJour-1', 'ordreDuJour-2'], isValidated: true });

      expect(() => plan.removeOrdresDuJour({ ...removal, ordreDuJourIds: ['ordreDuJour-1'] })).toThrow(
        JusticePresentationPlanAlreadyValidated,
      );
    });
  });

  describe('update', () => {
    const chairman = aUser({ duty: 'PRESIDENT', id: 'chairman-1', title: 'PRESIDENT_SIEGE' });
    const secretary = aUser({ duty: 'SECRETARY', id: 'secretary-1', role: 'ADJOINT_SECRETAIRE_GENERAL' });
    const command: UpdateJusticePresentationPlanCommand = {
      ordresDuJour: [
        {
          comment: ' hors délai ',
          formation: 'SIEGE',
          id: 'ordreDuJour-1',
          presentationPlan: { id: 'plan-1' },
          session: { id: 'session-1', name: 'T1' },
        },
      ],
      authorId: 'user-1',
      chairman,
      date: new DateOnly(2026, 2, 10),
      hasRenunciation: true,
      justiceContactId: '12',
      members: [
        { id: 'chairman-1', isAbsent: false },
        { id: 'member-1', isAbsent: false },
        { id: 'member-2', isAbsent: true },
      ],
      secretary,
      time: { hours: 9, minutes: 30, seconds: 0 },
    };
    it('should stay as it is when saved unchanged', () => {
      const plan = aDraft({ ordreDuJourIds: ['ordreDuJour-1'], isValidated: true });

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
      const plan = aDraft({ ordreDuJourIds: ['ordreDuJour-1'], isValidated: true });

      plan.update({
        ...command,
        members: [
          { id: 'chairman-1', isAbsent: false },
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

  it('should name the chairman and the members it recorded, for them to stay offered', () => {
    expect(aDraft({ ordreDuJourIds: ['ordreDuJour-1'] }).recordedMemberIds).toEqual([
      'chairman-1',
      'member-1',
      'member-2',
    ]);
  });

  describe('unPresent', () => {
    it('should refuse to unpresent a notice not presented', () => {
      const plan = aDraft({ ordreDuJourIds: ['ordreDuJour-1'], isValidated: true });

      expect(() => plan.unPresent()).toThrow(JusticePresentationPlanNotPresented);
    });
  });
});

const STORED_SETTINGS = JusticePresentationPlanSettings.from({
  ordresDuJour: [{ comment: 'hors délai', id: 'ordreDuJour-1' }],
  chairmanId: 'chairman-1',
  date: new DateOnly(2026, 2, 10),
  hasRenunciation: true,
  justiceContactId: '12',
  members: [
    { id: 'member-1', isAbsent: false },
    { id: 'member-2', isAbsent: true },
  ],
  secretaryId: 'secretary-1',
  time: { hours: 9, minutes: 30, seconds: 0 },
});

function aDraft(props: { ordreDuJourIds: readonly string[]; isValidated?: boolean; outdated?: boolean }) {
  return JusticePresentationPlan.from({
    ordreDuJourIds: props.ordreDuJourIds,
    content: JusticePresentationPlanContent.from([]),
    formation: 'SIEGE',
    id: 'plan-1',
    isPresented: false,
    isValidated: props.isValidated ?? false,
    outdated: props.outdated ?? false,
    settings: STORED_SETTINGS,
    startTime: { hours: 9, minutes: 0, seconds: 0 },
  });
}

function aUser(
  props: Partial<UpdateJusticePresentationPlanCommand['chairman']>,
): UpdateJusticePresentationPlanCommand['chairman'] {
  return {
    displayTitle: null,
    duty: null,
    firstName: 'Jeanne',
    gender: 'FEMALE',
    id: 'user-1',
    lastName: 'Dupont',
    role: 'MEMBRE_DU_SIEGE',
    title: null,
    ...props,
  };
}
