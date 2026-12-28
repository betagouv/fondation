import { DateOnly } from '../../../utils/date-only';

import {
  Application,
  ApplicationClosed,
  ApplicationMismatch,
  ApplicationReceived,
  type ApplicationReception,
  ApplicationReplaced,
  ApplicationWithdrawn,
  type AppelForCandidates,
  closedOn,
  DeadlinePassed,
  MissingAttachment,
  type SentApplication,
  type StoredApplication,
  UnknownAppel,
  UnknownMagistrat,
  UnknownTarget,
} from './application';

const LYON = {
  codejur: 'TJ  LYON',
  libelle: 'Tribunal judiciaire de Lyon',
  typeJur: 'TJ',
  ville_jur: 'LYON',
};
const TODAY = new DateOnly(2026, 12, 5);
const NOT_PROFILED = {
  adaptsGuidelines: false,
  chamber: null,
  precision: null,
  profiled: false,
  profiledPostId: null,
};
const FIRST_PRESIDENT = { ...NOT_PROFILED, id: 'first-president', position: 'FIRST_PRESIDENT' } as const;
const PROFILED_COUNSELLOR = {
  ...NOT_PROFILED,
  id: 'profiled-counsellor',
  position: 'COUNSELLOR',
  precision: 'chargé de mission',
  profiled: true,
  profiledPostId: 'charge-de-mission',
} as const;

const SPECIFIC_APPEL: AppelForCandidates = {
  deadline: new DateOnly(2026, 12, 31),
  openJuridictions: [],
  publishedOn: new DateOnly(2026, 12, 1),
  status: 'PUBLISHED',
  targetJuridictions: [{ ...LYON, adaptsGuidelines: false }],
  targetJuridictionTypes: [],
  targetPositions: [],
  type: 'SPECIFIC',
};

const DEPOSIT: SentApplication = {
  appelId: 'appel-1',
  attachment: null,
  changedAt: new Date('2026-12-05T18:42:00+01:00'),
  comment: null,
  contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
  id: 'application-1',
  magistratId: 'magistrat-1',
  magistratStatus: 'VERIFIED',
  priorProfession: { endedOn: new DateOnly(2012, 8, 31), profession: 'Avocat', workplace: 'Paris' },
  relatedMagistrats: [{ firstName: 'Claire', lastName: 'Martin', relationship: 'Sœur' }],
  spouse: { profession: 'Avocate', workplace: 'Lyon' },
  status: 'SUBMITTED',
  submittedAt: new Date('2026-12-03T10:15:00+01:00'),
  targetId: 'TJ  LYON',
};

function received(
  sent: SentApplication,
  reception: Partial<ApplicationReception> = {},
  stored: StoredApplication | null = null,
) {
  const application = Application.from(stored);
  application.receive(sent, {
    appel: SPECIFIC_APPEL,
    attachmentReceived: false,
    magistratKnown: true,
    today: TODAY,
    ...reception,
  });
  return application.messages;
}

describe('Application', () => {
  it('stores the deposit of an unknown application on the head of a juridiction the appel targets', () => {
    const { targetId: _, ...deposit } = DEPOSIT;

    expect(received(DEPOSIT)).toStrictEqual([
      new ApplicationReceived({ ...deposit, target: { id: 'TJ  LYON', type: 'JURIDICTION' } }),
    ]);
  });

  it('stores the deposit on a post of the Cour de cassation the appel targets with what the post is and its precision', () => {
    const appel: AppelForCandidates = {
      ...SPECIFIC_APPEL,
      targetJuridictions: [],
      targetPositions: [FIRST_PRESIDENT, PROFILED_COUNSELLOR],
      type: 'CCASS',
    };

    const [message] = received({ ...DEPOSIT, targetId: PROFILED_COUNSELLOR.id }, { appel });

    expect(message?.application.target).toEqual({
      id: PROFILED_COUNSELLOR.id,
      post: {
        chamber: null,
        position: 'COUNSELLOR',
        precision: 'chargé de mission',
        profiled: true,
        profiledPostId: 'charge-de-mission',
      },
      type: 'POSITION',
    });
  });

  it.each<[string, AppelForCandidates | null]>([
    ['unknown', null],
    ['not published', { ...SPECIFIC_APPEL, status: 'UNPUBLISHED' }],
    ['published from a later day', { ...SPECIFIC_APPEL, publishedOn: new DateOnly(2026, 12, 6) }],
  ])('refuses a deposit on an appel %s', (_, appel) => {
    expect(() => received(DEPOSIT, { appel })).toThrow(UnknownAppel);
  });

  it('refuses a deposit by an unknown magistrat, once the appel is known', () => {
    expect(() => received(DEPOSIT, { magistratKnown: false })).toThrow(UnknownMagistrat);
    expect(() => received(DEPOSIT, { appel: null, magistratKnown: false })).toThrow(UnknownAppel);
  });

  it('stores the deposit on the head of an open juridiction for a general appel', () => {
    const appel: AppelForCandidates = {
      ...SPECIFIC_APPEL,
      openJuridictions: [LYON],
      targetJuridictions: [],
      targetJuridictionTypes: ['TRIBUNAL_JUDICIAIRE'],
      type: 'GENERAL',
    };

    const [message] = received(DEPOSIT, { appel });

    expect(message?.application.target).toEqual({ id: 'TJ  LYON', type: 'JURIDICTION' });
  });

  it.each<[string, Partial<AppelForCandidates>, string]>([
    ['a juridiction a specific appel does not target', {}, 'CA  RENNES'],
    ['a post of the Cour de cassation for a specific appel', {}, PROFILED_COUNSELLOR.id],
    [
      'a juridiction no longer open for a general appel',
      { targetJuridictions: [], type: 'GENERAL' },
      'TJ  LYON',
    ],
    [
      'a juridiction of a type a general appel does not target',
      {
        openJuridictions: [LYON],
        targetJuridictions: [],
        targetJuridictionTypes: ['COUR_D_APPEL'],
        type: 'GENERAL',
      },
      'TJ  LYON',
    ],
    [
      'a post an appel of the Cour de cassation does not target',
      { targetJuridictions: [], targetPositions: [FIRST_PRESIDENT], type: 'CCASS' },
      PROFILED_COUNSELLOR.id,
    ],
  ])('refuses a deposit on %s', (_, appel, targetId) => {
    expect(() => received({ ...DEPOSIT, targetId }, { appel: { ...SPECIFIC_APPEL, ...appel } })).toThrow(
      UnknownTarget,
    );
  });

  describe('citing an attachment', () => {
    const citing: SentApplication = {
      ...DEPOSIT,
      attachment: { id: 'attachment-1', name: 'Curriculum vitae.pdf' },
    };

    it('stores the deposit with the attachment received before it', () => {
      const [message] = received(citing, { attachmentReceived: true });

      expect(message?.application.attachment).toEqual({ id: 'attachment-1', name: 'Curriculum vitae.pdf' });
    });

    it.each<[string, Partial<ApplicationReception>, Partial<SentApplication>, new () => Error]>([
      ['not received yet', {}, {}, MissingAttachment],
      ['on an unknown appel', { appel: null }, {}, UnknownAppel],
      ['by an unknown magistrat', { magistratKnown: false }, {}, UnknownMagistrat],
      ['on a post the appel does not target', {}, { targetId: 'CA  RENNES' }, UnknownTarget],
      [
        'changed after the deadline',
        {},
        { changedAt: new Date('2027-01-01T00:10:00+01:00') },
        DeadlinePassed,
      ],
    ])('refuses a deposit citing an attachment %s', (_, reception, change, refusal) => {
      expect(() => received({ ...citing, ...change }, { attachmentReceived: false, ...reception })).toThrow(
        refusal,
      );
    });

    it('stores the withdrawal of an unknown application without the attachment not received yet', () => {
      const [message] = received({ ...citing, status: 'WITHDRAWN' }, { attachmentReceived: false });

      expect(message?.application).toMatchObject({ attachment: null, status: 'WITHDRAWN' });
    });
  });

  it.each<[string, Partial<ApplicationReception>, Partial<SentApplication>, new () => Error]>([
    ['an unknown appel', { appel: null }, {}, UnknownAppel],
    ['an unknown magistrat', { magistratKnown: false }, {}, UnknownMagistrat],
    ['a post the appel does not target', {}, { targetId: 'CA  RENNES' }, UnknownTarget],
  ])('refuses the withdrawal of an unknown application on %s', (_, reception, change, refusal) => {
    expect(() => received({ ...DEPOSIT, ...change, status: 'WITHDRAWN' }, reception)).toThrow(refusal);
  });

  describe('once the deadline is over', () => {
    const later = { today: new DateOnly(2027, 1, 5) };

    it('stores a deposit changed on the deadline in Paris, whenever it comes in', () => {
      const deposit = { ...DEPOSIT, changedAt: new Date('2026-12-31T23:59:00+01:00') };

      expect(received(deposit, later)).toHaveLength(1);
    });

    it('refuses a deposit changed the day after the deadline in Paris, though still the deadline in UTC', () => {
      const deposit = { ...DEPOSIT, changedAt: new Date('2027-01-01T00:10:00+01:00') };

      expect(() => received(deposit, later)).toThrow(DeadlinePassed);
      expect(() => received({ ...deposit, targetId: 'CA  RENNES' }, later)).toThrow(UnknownTarget);
    });

    it('stores the withdrawal of an unknown application as withdrawn', () => {
      const { targetId: _, ...withdrawal } = {
        ...DEPOSIT,
        changedAt: new Date('2027-01-02T08:00:00+01:00'),
        status: 'WITHDRAWN' as const,
      };

      expect(received({ ...withdrawal, targetId: 'TJ  LYON' }, later)).toStrictEqual([
        new ApplicationReceived({ ...withdrawal, target: { id: 'TJ  LYON', type: 'JURIDICTION' } }),
      ]);
    });
  });

  describe('once stored', () => {
    const STORED: StoredApplication = {
      appelId: 'appel-1',
      attachment: null,
      changedAt: new Date('2026-12-04T09:00:00.500+01:00'),
      magistratId: 'magistrat-1',
      magistratNominatedOn: null,
      status: 'SUBMITTED',
      submittedAt: new Date('2026-12-03T10:15:00+01:00'),
      target: { id: 'TJ  LYON', type: 'JURIDICTION' },
    };

    it.each([
      ['older, by a millisecond', '2026-12-04T09:00:00.499+01:00'],
      ['changed at the same time', '2026-12-04T09:00:00.500+01:00'],
    ])('ignores a sending %s, before checking the appel', (_, changedAt) => {
      const sending = { ...DEPOSIT, changedAt: new Date(changedAt), targetId: 'CA  RENNES' };

      expect(received(sending, { appel: null }, STORED)).toEqual([]);
    });

    it.each<[string, Partial<SentApplication>]>([
      ['appel', { appelId: 'appel-2' }],
      ['post', { targetId: 'CA  RENNES' }],
      ['magistrat', { magistratId: 'magistrat-2' }],
    ])('refuses a later sending that changes its %s, before checking the appel', (_, change) => {
      expect(() => received({ ...DEPOSIT, ...change }, { appel: null }, STORED)).toThrow(ApplicationMismatch);
    });

    it('replaces it with a later sending, its related magistrats included', () => {
      const { targetId: _, ...change } = { ...DEPOSIT, relatedMagistrats: [] };

      expect(received({ ...DEPOSIT, relatedMagistrats: [] }, {}, STORED)).toStrictEqual([
        new ApplicationReplaced({ ...change, target: { id: 'TJ  LYON', type: 'JURIDICTION' } }),
      ]);
    });

    it('refuses a later change once the appel is no longer published', () => {
      expect(() =>
        received(DEPOSIT, { appel: { ...SPECIFIC_APPEL, status: 'UNPUBLISHED' } }, STORED),
      ).toThrow(UnknownAppel);
    });

    it.each<[string, AppelForCandidates | null]>([
      ['unknown', null],
      ['no longer published', { ...SPECIFIC_APPEL, status: 'UNPUBLISHED' }],
      ['no longer targeting its post', { ...SPECIFIC_APPEL, targetJuridictions: [] }],
      ['past its deadline', SPECIFIC_APPEL],
    ])('stores its withdrawal on an appel %s', (_, appel) => {
      const { targetId: _target, ...withdrawal } = {
        ...DEPOSIT,
        changedAt: new Date('2027-01-02T08:00:00+01:00'),
        status: 'WITHDRAWN' as const,
      };

      expect(
        received({ ...withdrawal, targetId: 'TJ  LYON' }, { appel, today: new DateOnly(2027, 1, 2) }, STORED),
      ).toStrictEqual([
        new ApplicationReplaced({ ...withdrawal, target: { id: 'TJ  LYON', type: 'JURIDICTION' } }),
      ]);
    });

    describe('withdrawn citing an attachment', () => {
      const withdrawal: SentApplication = {
        ...DEPOSIT,
        attachment: { id: 'attachment-2', name: 'Lettre de motivation.pdf' },
        changedAt: new Date('2027-01-02T08:00:00+01:00'),
        status: 'WITHDRAWN',
      };
      const attachment = { id: 'attachment-1', name: 'Curriculum vitae.pdf' };

      it('stores the withdrawal with the attachment received before it', () => {
        const [message] = received(withdrawal, { attachmentReceived: true }, { ...STORED, attachment });

        expect(message?.application.attachment).toEqual(withdrawal.attachment);
      });

      it.each([
        ['the attachment it has', attachment],
        ['no attachment, without any', null],
      ])('stores the withdrawal citing an attachment not received yet, keeping %s', (_, stored) => {
        const [message] = received(withdrawal, { appel: null }, { ...STORED, attachment: stored });

        expect(message?.application).toMatchObject({ attachment: stored, status: 'WITHDRAWN' });
      });
    });

    it('ignores an older sending citing an attachment not received, before checking it', () => {
      const sending: SentApplication = {
        ...DEPOSIT,
        attachment: { id: 'attachment-1', name: 'Curriculum vitae.pdf' },
        changedAt: new Date('2026-12-04T09:00:00+01:00'),
      };

      expect(received(sending, {}, STORED)).toEqual([]);
    });

    describe('once its magistrat is nominated', () => {
      const withdrawal: SentApplication = {
        ...DEPOSIT,
        changedAt: new Date('2026-12-11T08:00:00+01:00'),
        status: 'WITHDRAWN',
      };

      it('refuses its withdrawal when the nomination falls after the day of its deposit', () => {
        const closed = { ...STORED, magistratNominatedOn: new DateOnly(2026, 12, 10) };

        expect(() => received(withdrawal, {}, closed)).toThrow(ApplicationClosed);
      });

      it('judges it on the deposit Fondation has, not on the one the withdrawal carries', () => {
        const closed = { ...STORED, magistratNominatedOn: new DateOnly(2026, 12, 10) };
        const redated = { ...withdrawal, submittedAt: new Date('2026-12-11T08:00:00+01:00') };

        expect(() => received(redated, {}, closed)).toThrow(ApplicationClosed);
      });

      it.each<[string, Partial<StoredApplication>]>([
        ['the day of its deposit', { magistratNominatedOn: new DateOnly(2026, 12, 3) }],
        ['before its deposit', { magistratNominatedOn: new DateOnly(2026, 11, 2) }],
        ['never', { magistratNominatedOn: null }],
        [
          'the day of its deposit in Paris, though the day after in UTC',
          {
            magistratNominatedOn: new DateOnly(2026, 12, 3),
            submittedAt: new Date('2026-12-02T23:30:00Z'),
          },
        ],
      ])('stores its withdrawal when the nomination falls %s', (_, nomination) => {
        const [message] = received(withdrawal, {}, { ...STORED, ...nomination });

        expect(message?.application.status).toBe('WITHDRAWN');
      });

      it.each([
        ['before the nomination, though resent after it', '2026-12-09T18:00:00+01:00'],
        ['the day of the nomination', '2026-12-10T08:00:00+01:00'],
        ['the day of the nomination in Paris, though the day before in UTC', '2026-12-09T23:30:00Z'],
      ])('stores a withdrawal made %s', (_, changedAt) => {
        const closed = { ...STORED, magistratNominatedOn: new DateOnly(2026, 12, 10) };

        const [message] = received({ ...withdrawal, changedAt: new Date(changedAt) }, {}, closed);

        expect(message?.application.status).toBe('WITHDRAWN');
      });

      describe('on a day still to come when the extraction is imported', () => {
        // deposited on December 3, nominated on December 20 by the extraction imported on December 8
        const nominated: StoredApplication = { ...STORED, magistratNominatedOn: new DateOnly(2026, 12, 20) };

        it.each([
          ['open on a day before the nomination', new DateOnly(2026, 12, 10), null],
          ['open on the day of the nomination', new DateOnly(2026, 12, 20), null],
          [
            'closed from the day after the nomination',
            new DateOnly(2026, 12, 21),
            new DateOnly(2026, 12, 20),
          ],
        ])('keeps it %s', (_, on, closed) => {
          expect(closedOn(nominated, nominated.magistratNominatedOn, on)).toEqual(closed);
        });

        it('stores a withdrawal made before the nomination', () => {
          const before = { ...withdrawal, changedAt: new Date('2026-12-10T08:00:00+01:00') };

          const [message] = received(before, {}, nominated);

          expect(message?.application.status).toBe('WITHDRAWN');
        });

        it('refuses a withdrawal made the day after the nomination', () => {
          const after = { ...withdrawal, changedAt: new Date('2026-12-21T08:00:00+01:00') };

          expect(() => received(after, {}, nominated)).toThrow(ApplicationClosed);
        });
      });

      describe('after the day of its deposit', () => {
        const closed: StoredApplication = { ...STORED, magistratNominatedOn: new DateOnly(2026, 12, 10) };

        it('ignores an older withdrawal, before checking it', () => {
          const older = { ...withdrawal, changedAt: new Date('2026-12-04T09:00:00+01:00') };

          expect(received(older, {}, closed)).toEqual([]);
        });

        it('refuses a withdrawal naming another post as a mismatch, before checking it', () => {
          expect(() => received({ ...withdrawal, targetId: 'CA  RENNES' }, {}, closed)).toThrow(
            ApplicationMismatch,
          );
        });

        it('stores a change: the application stays closed', () => {
          const change = { ...DEPOSIT, changedAt: new Date('2026-12-11T08:00:00+01:00') };

          const [message] = received(change, {}, closed);

          expect(message).toBeInstanceOf(ApplicationReplaced);
          expect(
            closedOn(message!.application, closed.magistratNominatedOn, new DateOnly(2026, 12, 11)),
          ).toEqual(closed.magistratNominatedOn);
        });
      });
    });

    describe('once withdrawn', () => {
      const WITHDRAWN: StoredApplication = { ...STORED, status: 'WITHDRAWN' };

      it('refuses a later deposit or change: a new deposit takes a new identifier', () => {
        expect(() => received(DEPOSIT, {}, WITHDRAWN)).toThrow(ApplicationWithdrawn);
      });

      it('ignores a later withdrawal, keeping the date of the first one', () => {
        expect(received({ ...DEPOSIT, status: 'WITHDRAWN' }, {}, WITHDRAWN)).toStrictEqual([]);
      });
    });
  });
});
