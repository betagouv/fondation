import { DateOnly } from '../../../utils/date-only';

import {
  CALL_WITH_APPLICATIONS_KEPT,
  CallForApplications,
  CallForApplicationsCreated,
  CallAlreadyPublished,
  CallForApplicationsDeleted,
  callForApplicationsHeadingOf,
  callForApplicationsLogLabelOf,
  CallForApplicationsPublished,
  callForApplicationsTitleOf,
  CallForApplicationsUpdated,
  CallHasApplications,
  canChangeType,
  canDelete,
  canListApplications,
  canPublish,
  changeNeedsConfirmation,
  DeadlineBeforePublication,
  deletedCallForApplicationsLogLabelOf,
  ensureStaysOnline,
  deletionRefusalOf,
  DocumentDatesRequired,
  MissingTargetCourt,
  MissingTargetCourtType,
  MissingTargetPosition,
  OnlineCallPostponed,
  positionPrecisionLabelOf,
  PrecisionRequired,
  PublicationDatesChanged,
  PUBLISHED_CALL_KEPT,
  PublishedCallLocked,
  SignedDocumentLocked,
  SignedDocumentRequired,
  guidelinesAdaptationCheckRequired,
  sortedCourts,
  targetCourtTypeInSentenceOf,
  targetCourtOf,
  targetCourtTypeOf,
  targetLabelOf,
  typeChangeDiscardsText,
  typeChangeRefusalOf,
  TYPE_KEPT,
  TypeLocked,
  UnprofilablePosition,
  UntargetableCourt,
  VALIDATED_DOCUMENT_KEEPS_CALL,
  ValidatedDocumentLocked,
  type CallForApplicationsStatus,
  type KnownCourt,
} from './call-for-applications';

const metadata = {
  comment: null,
  deadline: null,
  guidelinesAdaptations: [],
  guidelinesAdaptedPositions: [],
  profiledPositions: [],
  publishedOn: null,
  targetCourts: [],
  targetCourtTypes: ['COURT_OF_APPEAL', 'JUDICIAL_COURT'],
  targetPositions: [],
  type: 'GENERAL',
} as const;
const TODAY = new DateOnly(2026, 11, 23);
const NO_KNOWN_COURT = { knownCourts: new Map<string, KnownCourt>() };
/** the referential as the finder serves it: a removed court stays known but no longer targetable */
const KNOWN_COURTS = new Map<string, KnownCourt>([
  ['CA  AGEN', { targetable: true, type: 'COURT_OF_APPEAL' }],
  ['TJ  AUCH', { targetable: true, type: 'JUDICIAL_COURT' }],
  ['TJ  CAHORS', { targetable: true, type: 'JUDICIAL_COURT' }],
  ['TSA MAMOUDZOU', { targetable: false, type: 'COURT_OF_APPEAL' }],
]);
const NO_VALUE = { dateAfter: null, dateBefore: null, typeAfter: null, typeBefore: null };
const AGENT = { id: 'agent', isAdmin: false };
const ADMIN = { id: 'admin', isAdmin: true };

function saved(status: 'PUBLISHED' | 'UNPUBLISHED' = 'UNPUBLISHED', hasApplications = false) {
  return CallForApplications.from({
    ...metadata,
    document: null,
    hasApplications,
    id: 'call',
    status,
  });
}

describe('CallForApplications', () => {
  describe('create', () => {
    it('creates the call with its comment without the surrounding spaces', () => {
      const createdOn = new DateOnly(2026, 11, 23);
      const call = CallForApplications.create({
        ...NO_KNOWN_COURT,
        ...metadata,
        authorId: 'author',
        comment: '  Postes de présidents  ',
        createdOn,
      });

      expect(call.messages).toEqual([
        new CallForApplicationsCreated('author', createdOn, call.id, {
          ...metadata,
          comment: 'Postes de présidents',
        }),
      ]);
    });

    it('creates the call without a comment left with spaces only', () => {
      const call = CallForApplications.create({
        ...NO_KNOWN_COURT,
        ...metadata,
        authorId: 'author',
        comment: '   ',
        createdOn: new DateOnly(2026, 11, 23),
      });

      expect(call.messages).toMatchObject([{ metadata: { comment: null } }]);
    });

    it('refuses a deadline before the publication', () => {
      expect(() =>
        CallForApplications.create({
          ...NO_KNOWN_COURT,
          ...metadata,
          authorId: 'author',
          createdOn: new DateOnly(2026, 11, 23),
          deadline: new DateOnly(2026, 11, 30),
          publishedOn: new DateOnly(2026, 12, 1),
        }),
      ).toThrow(DeadlineBeforePublication);
    });

    it('accepts a deadline on the day of the publication', () => {
      const call = CallForApplications.create({
        ...NO_KNOWN_COURT,
        ...metadata,
        authorId: 'author',
        createdOn: new DateOnly(2026, 11, 23),
        deadline: new DateOnly(2026, 12, 1),
        publishedOn: new DateOnly(2026, 12, 1),
      });

      expect(call.messages).toHaveLength(1);
    });
  });

  describe('update', () => {
    it('names only the fields that changed in the order of the form', () => {
      const call = saved();
      const changed = { ...metadata, comment: 'Postes vacants', deadline: new DateOnly(2027, 1, 15) };

      call.update({ ...NO_KNOWN_COURT, ...changed, actor: AGENT, today: TODAY });

      expect(call.messages).toEqual([
        new CallForApplicationsUpdated(
          { added: [], removed: [] },
          { added: [], removed: [] },
          'agent',
          { added: [], removed: [] },
          false,
          'KEPT',
          [
            { ...NO_VALUE, change: 'ADDED', dateAfter: new DateOnly(2027, 1, 15), field: 'DEADLINE' },
            { ...NO_VALUE, change: 'ADDED', field: 'COMMENT' },
          ],
          'call',
          changed,
          { added: [], removed: [] },
          [],
          { added: [], removed: [] },
          false,
        ),
      ]);
    });

    it('tells a field emptied from a field given another value', () => {
      const call = CallForApplications.from({
        document: null,
        ...metadata,
        comment: 'Postes vacants',
        deadline: new DateOnly(2027, 1, 15),
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
      });

      call.update({ ...NO_KNOWN_COURT, ...metadata, actor: AGENT, comment: 'Postes créés', today: TODAY });

      expect(call.messages).toMatchObject([
        {
          fields: [
            { change: 'REMOVED', field: 'DEADLINE' },
            { change: 'CHANGED', field: 'COMMENT' },
          ],
        },
      ]);
    });

    it('leaves no trace when nothing changed', () => {
      const call = saved();

      call.update({ ...NO_KNOWN_COURT, ...metadata, actor: AGENT, today: TODAY });

      expect(call.messages).toEqual([]);
    });

    it('refuses a deadline before the publication', () => {
      expect(() =>
        saved().update({
          ...NO_KNOWN_COURT,
          ...metadata,
          actor: AGENT,
          deadline: new DateOnly(2026, 11, 30),
          publishedOn: new DateOnly(2026, 12, 1),
          today: TODAY,
        }),
      ).toThrow(DeadlineBeforePublication);
    });

    it('refuses an agent once the call is published', () => {
      expect(() =>
        saved('PUBLISHED').update({
          ...NO_KNOWN_COURT,
          ...metadata,
          actor: AGENT,
          comment: 'Corrigé',
          today: TODAY,
        }),
      ).toThrow(PublishedCallLocked);
    });

    it('refuses an administrator to postpone a call the candidates already see', () => {
      const online = CallForApplications.from({
        ...metadata,
        document: null,
        hasApplications: false,
        id: 'call',
        publishedOn: TODAY,
        status: 'PUBLISHED',
      });

      expect(() =>
        online.update({
          ...NO_KNOWN_COURT,
          ...metadata,
          actor: ADMIN,
          publishedOn: new DateOnly(2026, 11, 24),
          today: TODAY,
        }),
      ).toThrow(OnlineCallPostponed);
    });

    it('asks for the publication date its document prints rather than refusing to take an online call off', () => {
      const online = CallForApplications.from({
        ...metadata,
        deadline: new DateOnly(2027, 1, 15),
        document: { isEdited: false, status: 'PUBLISHED' },
        hasApplications: false,
        id: 'call',
        publishedOn: TODAY,
        status: 'PUBLISHED',
      });

      expect(() =>
        online.update({
          ...NO_KNOWN_COURT,
          ...metadata,
          actor: ADMIN,
          deadline: new DateOnly(2027, 1, 15),
          today: TODAY,
        }),
      ).toThrow(DocumentDatesRequired);
    });

    it('lets an administrator change a published call', () => {
      const call = saved('PUBLISHED');

      call.update({ ...NO_KNOWN_COURT, ...metadata, actor: ADMIN, comment: 'Corrigé', today: TODAY });

      expect(call.messages).toMatchObject([{ fields: [{ change: 'ADDED', field: 'COMMENT' }] }]);
    });

    describe('its type', () => {
      const toCourOfCassation = { targetPositions: ['COUNSELLOR'], type: 'CCASS' } as const;

      it.each([
        ['a published call', 'PUBLISHED', false],
        ['an unpublished call that received an application', 'UNPUBLISHED', true],
      ] as const)('stays even for an administrator on %s', (_state, status, hasApplications) => {
        expect(() =>
          saved(status, hasApplications).update({
            ...NO_KNOWN_COURT,
            ...metadata,
            ...toCourOfCassation,
            actor: ADMIN,
            today: TODAY,
          }),
        ).toThrow(TypeLocked);
      });

      it('changes while the call is neither published nor received an application', () => {
        const call = saved();

        call.update({ ...NO_KNOWN_COURT, ...metadata, ...toCourOfCassation, actor: AGENT, today: TODAY });

        expect(call.messages).toMatchObject([
          {
            fields: [
              { field: 'TYPE', typeAfter: 'CCASS', typeBefore: 'GENERAL' },
              { change: 'CHANGED', field: 'TARGET_COURT_TYPES' },
              { field: 'TARGET_POSITIONS' },
            ],
          },
        ]);
      });

      it('lets an administrator change another field of a published call that received an application sending its type back', () => {
        const call = saved('PUBLISHED', true);

        call.update({ ...NO_KNOWN_COURT, ...metadata, actor: ADMIN, comment: 'Corrigé', today: TODAY });

        expect(call.messages).toMatchObject([{ fields: [{ change: 'ADDED', field: 'COMMENT' }] }]);
      });

      it('tells an agent the call is published rather than that its type stays', () => {
        expect(() =>
          saved('PUBLISHED').update({
            ...NO_KNOWN_COURT,
            ...metadata,
            ...toCourOfCassation,
            actor: AGENT,
            today: TODAY,
          }),
        ).toThrow(PublishedCallLocked);
      });
    });

    it.each([
      {
        actor: AGENT,
        changed: { deadline: new DateOnly(2027, 1, 20) },
        documentBackToDraft: true,
        status: 'UNPUBLISHED',
      },
      {
        actor: AGENT,
        changed: { comment: 'Postes vacants' },
        documentBackToDraft: false,
        status: 'UNPUBLISHED',
      },
      {
        actor: AGENT,
        changed: { publishedOn: new DateOnly(2026, 12, 8) },
        documentBackToDraft: false,
        status: 'UNPUBLISHED',
      },
      {
        actor: ADMIN,
        changed: { deadline: new DateOnly(2027, 1, 20) },
        documentBackToDraft: true,
        status: 'PUBLISHED',
      },
    ] as const)(
      'sends a validated document back to draft once what it prints changes: $changed $status',
      ({ actor, changed, documentBackToDraft, status }) => {
        const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
        const call = CallForApplications.from({
          ...metadata,
          ...dates,
          document: { isEdited: false, status: 'VALIDATED' },
          hasApplications: false,
          id: 'call',
          status,
        });

        call.update({ ...NO_KNOWN_COURT, ...metadata, ...dates, ...changed, actor, today: TODAY });

        expect(call.messages).toMatchObject([{ documentBackToDraft }]);
      },
    );

    describe('once the president signed the document', () => {
      const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
      const signed = (status: CallForApplicationsStatus) =>
        CallForApplications.from({
          ...metadata,
          ...dates,
          document: { isEdited: false, status: 'SIGNED' },
          hasApplications: false,
          id: 'call',
          status,
        });

      it('refuses to change what the document prints since the signed version would no longer be its text', () => {
        const call = signed('UNPUBLISHED');

        expect(() =>
          call.update({
            ...NO_KNOWN_COURT,
            ...metadata,
            ...dates,
            actor: AGENT,
            deadline: new DateOnly(2027, 1, 20),
            today: TODAY,
          }),
        ).toThrow(SignedDocumentLocked);
      });

      it('changes what the document does not print', () => {
        const call = signed('UNPUBLISHED');

        call.update({
          ...NO_KNOWN_COURT,
          ...metadata,
          ...dates,
          actor: AGENT,
          comment: 'Postes vacants',
          today: TODAY,
        });

        expect(call.messages).toMatchObject([{ documentBackToDraft: false, signedVersionOutdated: false }]);
      });
    });

    describe('once the call is published with its signed document', () => {
      const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
      const published = () =>
        CallForApplications.from({
          ...metadata,
          ...dates,
          document: { isEdited: false, status: 'PUBLISHED' },
          hasApplications: false,
          id: 'call',
          status: 'PUBLISHED',
        });

      it.each([
        { changed: { deadline: new DateOnly(2027, 1, 20) }, signedAgain: true },
        { changed: { comment: 'Postes vacants' }, signedAgain: false },
      ] as const)(
        'has the document signed again once what it prints changes: $changed',
        ({ changed, signedAgain }) => {
          const call = published();

          call.update({ ...NO_KNOWN_COURT, ...metadata, ...dates, ...changed, actor: ADMIN, today: TODAY });

          expect(call.messages).toMatchObject([
            { documentBackToDraft: signedAgain, signedVersionOutdated: signedAgain },
          ]);
        },
      );
    });

    it.each([
      { changed: { deadline: new DateOnly(2027, 1, 20) }, editedText: 'OUTDATED' },
      { changed: { comment: 'Postes vacants' }, editedText: 'KEPT' },
      { changed: { publishedOn: new DateOnly(2026, 12, 8) }, editedText: 'KEPT' },
    ] as const)(
      'marks a text edited by hand outdated once what it prints changes: $changed',
      ({ changed, editedText }) => {
        const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
        const call = CallForApplications.from({
          ...metadata,
          ...dates,
          document: { isEdited: true, status: 'DRAFT' },
          hasApplications: false,
          id: 'call',
          status: 'UNPUBLISHED',
        });

        call.update({ ...NO_KNOWN_COURT, ...metadata, ...dates, ...changed, actor: AGENT, today: TODAY });

        expect(call.messages).toMatchObject([{ editedText }]);
      },
    );

    it('discards a text edited by hand for the template of another type and says so in the history', () => {
      const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
      const call = CallForApplications.from({
        ...metadata,
        ...dates,
        document: { isEdited: true, status: 'DRAFT' },
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
      });

      call.update({
        ...NO_KNOWN_COURT,
        ...metadata,
        ...dates,
        actor: AGENT,
        targetPositions: ['COUNSELLOR'],
        today: TODAY,
        type: 'CCASS',
      });

      expect(call.messages).toMatchObject([
        {
          editedText: 'DISCARDED',
          fields: [
            { field: 'TYPE' },
            { field: 'TARGET_COURT_TYPES' },
            { field: 'TARGET_POSITIONS' },
            { change: 'CHANGED', field: 'DOCUMENT_TEXT' },
          ],
        },
      ]);
    });

    it('keeps both dates of a call whose document prints them', () => {
      const call = CallForApplications.from({
        ...metadata,
        deadline: new DateOnly(2027, 1, 15),
        document: { isEdited: false, status: 'DRAFT' },
        hasApplications: false,
        id: 'call',
        publishedOn: new DateOnly(2026, 12, 7),
        status: 'UNPUBLISHED',
      });

      expect(() =>
        call.update({
          ...NO_KNOWN_COURT,
          ...metadata,
          actor: AGENT,
          publishedOn: new DateOnly(2026, 12, 7),
          today: TODAY,
        }),
      ).toThrow(DocumentDatesRequired);
    });
  });

  describe('guidelinesAdaptationCheckRequired', () => {
    it.each([
      { adaptations: [], positions: [], reminds: false, type: 'GENERAL' },
      { adaptations: [], positions: [], reminds: true, type: 'SPECIFIC' },
      { adaptations: ['TJ  AUCH'], positions: [], reminds: false, type: 'SPECIFIC' },
      { adaptations: [], positions: [], reminds: true, type: 'CCASS' },
      { adaptations: [], positions: ['COUNSELLOR'], reminds: false, type: 'CCASS' },
    ] as const)(
      'reminds a $type call adapting $adaptations and $positions: $reminds',
      ({ adaptations, positions, reminds, type }) => {
        expect(
          guidelinesAdaptationCheckRequired({
            guidelinesAdaptations: adaptations,
            guidelinesAdaptedPositions: positions,
            type,
          }),
        ).toBe(reminds);
      },
    );
  });

  describe('deletionRefusalOf', () => {
    it.each([
      {
        actor: AGENT,
        documentStatus: 'VALIDATED',
        refusal: VALIDATED_DOCUMENT_KEEPS_CALL,
        status: 'UNPUBLISHED',
      },
      { actor: AGENT, documentStatus: 'DRAFT', refusal: null, status: 'UNPUBLISHED' },
      { actor: AGENT, documentStatus: null, refusal: PUBLISHED_CALL_KEPT, status: 'PUBLISHED' },
      { actor: ADMIN, documentStatus: 'PUBLISHED', refusal: null, status: 'PUBLISHED' },
      {
        actor: AGENT,
        documentStatus: 'SIGNED',
        refusal: VALIDATED_DOCUMENT_KEEPS_CALL,
        status: 'UNPUBLISHED',
      },
    ] as const)(
      'explains a refused deletion: $documentStatus $status',
      ({ actor, documentStatus, refusal, status }) => {
        expect(deletionRefusalOf({ documentStatus, hasApplications: false, status }, actor)).toBe(refusal);
      },
    );
  });

  describe('publish', () => {
    const PUBLISHED_ON = DateOnly.fromString('2027-01-04', 'yyyy-MM-dd');
    const DEADLINE = DateOnly.fromString('2027-02-01', 'yyyy-MM-dd');
    const dated = (
      status: CallForApplicationsStatus,
      documentStatus: 'DRAFT' | 'VALIDATED' | 'SIGNED' | 'PUBLISHED' | null,
    ) =>
      CallForApplications.from({
        ...metadata,
        deadline: DEADLINE,
        document: documentStatus && { isEdited: false, status: documentStatus },
        hasApplications: false,
        id: 'call',
        publishedOn: PUBLISHED_ON,
        status,
      });
    const confirmed = { actor: AGENT, deadline: DEADLINE, publishedOn: PUBLISHED_ON };

    it('publishes a call whose document the president signed', () => {
      const call = dated('UNPUBLISHED', 'SIGNED');

      call.publish(confirmed);

      expect(call.messages).toEqual([new CallForApplicationsPublished('agent', 'call')]);
    });

    it.each([
      ['its publication', { publishedOn: null }],
      ['its deadline', { deadline: null }],
    ] as const)('cannot be published without %s that the user checks', (_date, missing) => {
      expect(
        canPublish({
          deadline: DEADLINE,
          documentStatus: 'SIGNED',
          publishedOn: PUBLISHED_ON,
          ...missing,
        }),
      ).toBe(false);
    });

    it('refuses a call already published', () => {
      expect(() => dated('PUBLISHED', 'PUBLISHED').publish(confirmed)).toThrow(CallAlreadyPublished);
    });

    it.each([null, 'DRAFT', 'VALIDATED'] as const)(
      'refuses a call whose document is %s since the website publishes the signed version',
      (documentStatus) => {
        expect(() => dated('UNPUBLISHED', documentStatus).publish(confirmed)).toThrow(SignedDocumentRequired);
      },
    );

    it.each([
      ['publication', { ...confirmed, publishedOn: DateOnly.fromString('2027-01-05', 'yyyy-MM-dd') }],
      ['deadline', { ...confirmed, deadline: DateOnly.fromString('2027-02-02', 'yyyy-MM-dd') }],
    ] as const)('refuses a %s date that changed since the user checked it', (_date, command) => {
      expect(() => dated('UNPUBLISHED', 'SIGNED').publish(command)).toThrow(PublicationDatesChanged);
    });
  });

  describe('canChangeType', () => {
    it.each([
      { allowed: false, hasApplications: false, refusal: TYPE_KEPT, status: 'PUBLISHED' },
      { allowed: false, hasApplications: true, refusal: TYPE_KEPT, status: 'UNPUBLISHED' },
      { allowed: true, hasApplications: false, refusal: null, status: 'UNPUBLISHED' },
    ] as const)(
      'tells whether the type may still change and why not: $status, applications $hasApplications',
      ({ allowed, hasApplications, refusal, status }) => {
        const call = { hasApplications, status };

        expect({ allowed: canChangeType(call), refusal: typeChangeRefusalOf(call) }).toEqual({
          allowed,
          refusal,
        });
      },
    );
  });

  describe('delete', () => {
    it('refuses an agent once the SG validated the document of the call', () => {
      const call = CallForApplications.from({
        ...metadata,
        document: { isEdited: false, status: 'VALIDATED' },
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
      });

      expect(() => call.delete(AGENT)).toThrow(ValidatedDocumentLocked);
    });

    it('deletes an unpublished call', () => {
      const call = saved();

      call.delete(AGENT);

      expect(call.messages).toEqual([new CallForApplicationsDeleted('agent', 'call')]);
    });

    it('refuses an agent once the call is published', () => {
      expect(() => saved('PUBLISHED').delete(AGENT)).toThrow(PublishedCallLocked);
    });

    it('lets an administrator delete a published call', () => {
      const call = saved('PUBLISHED');

      call.delete(ADMIN);

      expect(call.messages).toEqual([new CallForApplicationsDeleted('admin', 'call')]);
    });

    it('refuses even an administrator once the call received an application', () => {
      const call = CallForApplications.from({
        ...metadata,
        hasApplications: true,
        document: null,
        id: 'call',
        status: 'PUBLISHED',
      });

      expect(() => call.delete(ADMIN)).toThrow(CallHasApplications);
    });
  });

  describe('a call for the Cour de cassation', () => {
    const ccass = {
      ...metadata,
      authorId: 'author',
      createdOn: new DateOnly(2026, 11, 25),
      targetCourtTypes: [],
      type: 'CCASS',
    } as const;

    it('refuses a call that targets no position', () => {
      expect(() => CallForApplications.create({ ...NO_KNOWN_COURT, ...ccass, targetPositions: [] })).toThrow(
        MissingTargetPosition,
      );
    });

    it('keeps each position once, in the order of the hierarchy', () => {
      const call = CallForApplications.create({
        ...NO_KNOWN_COURT,
        ...ccass,
        targetPositions: ['COUNSELLOR', 'FIRST_PRESIDENT', 'COUNSELLOR'],
      });

      expect(call.messages).toMatchObject([
        { metadata: { targetPositions: ['FIRST_PRESIDENT', 'COUNSELLOR'] } },
      ]);
    });

    it('notes nothing when the positions read come back in another order', () => {
      const call = CallForApplications.from({
        document: null,
        ...ccass,
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
        targetPositions: ['COUNSELLOR', 'FIRST_PRESIDENT'],
      });

      call.update({
        ...NO_KNOWN_COURT,
        ...ccass,
        actor: AGENT,
        targetPositions: ['FIRST_PRESIDENT', 'COUNSELLOR'],
        today: TODAY,
      });

      expect(call.messages).toEqual([]);
    });

    it('names the positions an update changed', () => {
      const call = CallForApplications.from({
        document: null,
        ...ccass,
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
        targetPositions: ['COUNSELLOR'],
      });

      call.update({
        ...NO_KNOWN_COURT,
        ...ccass,
        actor: AGENT,
        targetPositions: ['COUNSELLOR', 'CHAMBER_PRESIDENT'],
        today: TODAY,
      });

      expect(call.messages).toMatchObject([{ fields: [{ change: 'ADDED', field: 'TARGET_POSITIONS' }] }]);
    });

    it('keeps an adaptation of the guidelines only for a position the call targets', () => {
      const call = CallForApplications.create({
        ...NO_KNOWN_COURT,
        ...ccass,
        guidelinesAdaptedPositions: ['AUDITOR_SECOND_GRADE', 'COUNSELLOR', 'AUDITOR_FIRST_GRADE'],
        targetPositions: ['AUDITOR_FIRST_GRADE', 'AUDITOR_SECOND_GRADE'],
      });

      expect(call.messages).toMatchObject([
        { metadata: { guidelinesAdaptedPositions: ['AUDITOR_SECOND_GRADE', 'AUDITOR_FIRST_GRADE'] } },
      ]);
    });

    it('carries the positions added to the adaptation and removed from it for the journal', () => {
      const call = CallForApplications.from({
        document: null,
        ...ccass,
        guidelinesAdaptedPositions: ['COUNSELLOR'],
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
        targetPositions: ['COUNSELLOR', 'AUDITOR_FIRST_GRADE'],
      });

      call.update({
        ...NO_KNOWN_COURT,
        ...ccass,
        actor: AGENT,
        guidelinesAdaptedPositions: ['AUDITOR_FIRST_GRADE'],
        targetPositions: ['COUNSELLOR', 'AUDITOR_FIRST_GRADE'],
        today: TODAY,
      });

      expect(call.messages).toMatchObject([
        {
          adaptedPositions: { added: ['AUDITOR_FIRST_GRADE'], removed: ['COUNSELLOR'] },
          fields: [{ change: 'CHANGED', field: 'GUIDELINES_ADAPTATION' }],
        },
      ]);
    });

    describe('a profiled position', () => {
      const SRI = 'chargé de mission à la première présidence, chef du service des relations internationales';

      it('keeps the targeted profiled positions with their precision without the surrounding spaces', () => {
        const call = CallForApplications.create({
          ...NO_KNOWN_COURT,
          ...ccass,
          profiledPositions: [
            { position: 'REFERENDARY_COUNSELLOR', precision: '  ' },
            { position: 'AUDITOR_FIRST_GRADE', precision: ` ${SRI} ` },
            { position: 'COUNSELLOR', precision: 'no longer targeted' },
          ],
          targetPositions: ['AUDITOR_FIRST_GRADE', 'REFERENDARY_COUNSELLOR'],
        });

        expect(call.messages).toMatchObject([
          {
            metadata: {
              profiledPositions: [
                { position: 'REFERENDARY_COUNSELLOR', precision: null },
                { position: 'AUDITOR_FIRST_GRADE', precision: SRI },
              ],
            },
          },
        ]);
      });

      describe('with a document that prints the precisions', () => {
        const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
        const printed = () =>
          CallForApplications.from({
            ...ccass,
            ...dates,
            document: { isEdited: false, status: 'DRAFT' },
            hasApplications: false,
            id: 'call',
            profiledPositions: [{ position: 'COUNSELLOR', precision: SRI }],
            status: 'UNPUBLISHED',
            targetPositions: ['COUNSELLOR', 'REFERENDARY_COUNSELLOR'],
          });
        const profiling = (counsellor: string | null, referendary: string | null) => ({
          ...NO_KNOWN_COURT,
          ...ccass,
          ...dates,
          actor: AGENT,
          profiledPositions: [
            { position: 'COUNSELLOR' as const, precision: counsellor },
            { position: 'REFERENDARY_COUNSELLOR' as const, precision: referendary },
          ],
          targetPositions: ['COUNSELLOR' as const, 'REFERENDARY_COUNSELLOR' as const],
          today: TODAY,
        });

        it.each([
          ['a position newly profiled without its precision', SRI, null],
          ['an emptied precision', ' ', SRI],
        ])('refuses %s', (_, counsellor, referendary) => {
          expect(() => printed().update(profiling(counsellor, referendary))).toThrow(PrecisionRequired);
        });

        it('profiles a new position with its precision', () => {
          expect(() => printed().update(profiling(SRI, SRI))).not.toThrow();
        });

        it.each([
          [
            'a position',
            { targetPositions: ['COUNSELLOR', 'REFERENDARY_COUNSELLOR', 'AUDITOR_FIRST_GRADE'] },
          ],
          ['a profiled position', { profiledPositions: [] }],
          ['a precision', { profiledPositions: [{ position: 'COUNSELLOR', precision: 'Autre précision' }] }],
          ['an adapted position', { guidelinesAdaptedPositions: ['COUNSELLOR'] }],
        ] as const)('outdates a text edited by hand once %s changes', (_, changed) => {
          const call = CallForApplications.from({
            ...ccass,
            ...dates,
            document: { isEdited: true, status: 'DRAFT' },
            hasApplications: false,
            id: 'call',
            profiledPositions: [{ position: 'COUNSELLOR', precision: SRI }],
            status: 'UNPUBLISHED',
            targetPositions: ['COUNSELLOR', 'REFERENDARY_COUNSELLOR'],
          });

          call.update({
            ...profiling(SRI, null),
            profiledPositions: [{ position: 'COUNSELLOR', precision: SRI }],
            ...changed,
            today: TODAY,
          });

          expect(call.messages).toMatchObject([{ editedText: 'OUTDATED' }]);
        });
      });

      it('refuses to profile a position other than an auditor or a counsellor', () => {
        expect(() =>
          CallForApplications.create({
            ...NO_KNOWN_COURT,
            ...ccass,
            profiledPositions: [{ position: 'CHAMBER_PRESIDENT', precision: null }],
            targetPositions: ['CHAMBER_PRESIDENT'],
          }),
        ).toThrow(UnprofilablePosition);
      });

      it('notes the profiled positions an update added and removed with the precision typed while profiling', () => {
        const call = CallForApplications.from({
          document: null,
          ...ccass,
          hasApplications: false,
          id: 'call',
          profiledPositions: [{ position: 'COUNSELLOR', precision: null }],
          status: 'UNPUBLISHED',
          targetPositions: ['COUNSELLOR', 'REFERENDARY_COUNSELLOR'],
        });

        call.update({
          ...NO_KNOWN_COURT,
          ...ccass,
          actor: AGENT,
          profiledPositions: [{ position: 'REFERENDARY_COUNSELLOR', precision: SRI }],
          targetPositions: ['COUNSELLOR', 'REFERENDARY_COUNSELLOR'],
          today: TODAY,
        });

        expect(call.messages).toMatchObject([
          {
            fields: [
              { change: 'CHANGED', field: 'PROFILED_POSITIONS' },
              { change: 'CHANGED', field: 'POSITION_PRECISION' },
            ],
            precisions: [{ change: 'ADDED', position: 'REFERENDARY_COUNSELLOR' }],
            profiled: { added: ['REFERENDARY_COUNSELLOR'], removed: ['COUNSELLOR'] },
          },
        ]);
      });

      it.each([
        {
          after: [SRI, null],
          before: [null, null],
          precisions: [{ change: 'ADDED', position: 'COUNSELLOR' }],
        },
        {
          after: [null, null],
          before: [SRI, null],
          precisions: [{ change: 'REMOVED', position: 'COUNSELLOR' }],
        },
        {
          after: ['affecté au service de documentation', null],
          before: [SRI, null],
          precisions: [{ change: 'CHANGED', position: 'COUNSELLOR' }],
        },
        {
          after: [SRI, null],
          before: [null, SRI],
          precisions: [
            { change: 'ADDED', position: 'COUNSELLOR' },
            { change: 'REMOVED', position: 'REFERENDARY_COUNSELLOR' },
          ],
        },
      ] as const)(
        'notes the precision of each position from $before to $after',
        ({ after, before, precisions }) => {
          const profiledOf = ([counsellor, referendary]: readonly [string | null, string | null]) => [
            { position: 'COUNSELLOR' as const, precision: counsellor },
            { position: 'REFERENDARY_COUNSELLOR' as const, precision: referendary },
          ];
          const targetPositions = ['COUNSELLOR', 'REFERENDARY_COUNSELLOR'] as const;
          const call = CallForApplications.from({
            document: null,
            ...ccass,
            hasApplications: false,
            id: 'call',
            profiledPositions: profiledOf(before),
            status: 'UNPUBLISHED',
            targetPositions,
          });

          call.update({
            ...NO_KNOWN_COURT,
            ...ccass,
            actor: AGENT,
            profiledPositions: profiledOf(after),
            targetPositions,
            today: TODAY,
          });

          expect(call.messages).toMatchObject([
            { fields: [{ change: 'CHANGED', field: 'POSITION_PRECISION' }], precisions },
          ]);
        },
      );
    });
  });

  describe('a specific call', () => {
    const specific = {
      ...metadata,
      authorId: 'author',
      createdOn: new DateOnly(2026, 11, 26),
      knownCourts: KNOWN_COURTS,
      targetCourtTypes: [],
      type: 'SPECIFIC',
    } as const;

    it('keeps an adaptation of the guidelines only for a court the call targets', () => {
      const call = CallForApplications.create({
        ...specific,
        guidelinesAdaptations: ['TJ  AUCH', 'CA  AGEN', 'TJ  AUCH'],
        targetCourts: ['TJ  AUCH'],
      });

      expect(call.messages).toMatchObject([{ metadata: { guidelinesAdaptations: ['TJ  AUCH'] } }]);
    });

    it('carries the courts added to the adaptation and removed from it for the journal', () => {
      const call = CallForApplications.from({
        document: null,
        ...specific,
        guidelinesAdaptations: ['CA  AGEN'],
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
        targetCourts: ['CA  AGEN', 'TJ  AUCH'],
      });

      call.update({
        ...specific,
        actor: AGENT,
        guidelinesAdaptations: ['TJ  AUCH'],
        targetCourts: ['CA  AGEN', 'TJ  AUCH'],
        today: TODAY,
      });

      expect(call.messages).toMatchObject([
        {
          adaptations: { added: ['TJ  AUCH'], removed: ['CA  AGEN'] },
          fields: [{ change: 'CHANGED', field: 'GUIDELINES_ADAPTATION' }],
        },
      ]);
    });

    it.each([
      ['the courts', { guidelinesAdaptations: [], targetCourts: ['TJ  AUCH', 'TJ  CAHORS'] }],
      ['the adaptation', { guidelinesAdaptations: ['TJ  AUCH'], targetCourts: ['TJ  AUCH'] }],
    ] as const)('marks a text edited by hand outdated once %s it prints change', (_, changed) => {
      const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
      const call = CallForApplications.from({
        ...specific,
        ...dates,
        document: { isEdited: true, status: 'DRAFT' },
        guidelinesAdaptations: [],
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
        targetCourts: ['TJ  AUCH'],
      });

      call.update({ ...specific, ...dates, ...changed, actor: AGENT, today: TODAY });

      expect(call.messages).toMatchObject([{ editedText: 'OUTDATED' }]);
    });

    it('drops from the adaptation a court removed from the targets', () => {
      const call = CallForApplications.from({
        document: null,
        ...specific,
        guidelinesAdaptations: ['CA  AGEN'],
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
        targetCourts: ['CA  AGEN', 'TJ  AUCH'],
      });

      call.update({
        ...specific,
        actor: AGENT,
        guidelinesAdaptations: ['CA  AGEN'],
        targetCourts: ['TJ  AUCH'],
        today: TODAY,
      });

      expect(call.messages).toMatchObject([
        {
          adaptations: { added: [], removed: ['CA  AGEN'] },
          fields: [
            { change: 'REMOVED', field: 'TARGET_COURTS' },
            { change: 'REMOVED', field: 'GUIDELINES_ADAPTATION' },
          ],
          metadata: { guidelinesAdaptations: [] },
        },
      ]);
    });

    it('refuses a call that targets no court', () => {
      expect(() => CallForApplications.create({ ...specific, targetCourts: [] })).toThrow(MissingTargetCourt);
    });

    it('refuses a court that a call cannot target', () => {
      expect(() =>
        CallForApplications.create({ ...specific, targetCourts: ['CA  AGEN', 'TGI AUCH'] }),
      ).toThrow(UntargetableCourt);
    });

    it('keeps each court once', () => {
      const call = CallForApplications.create({
        ...specific,
        targetCourts: ['TJ  AUCH', 'CA  AGEN', 'TJ  AUCH'],
      });

      expect(call.messages).toMatchObject([{ metadata: { targetCourts: ['CA  AGEN', 'TJ  AUCH'] } }]);
    });

    it('keeps a court removed since the call targeted it', () => {
      const call = CallForApplications.from({
        document: null,
        ...specific,
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
        targetCourts: ['TSA MAMOUDZOU'],
      });

      call.update({
        ...specific,
        actor: AGENT,
        comment: 'Corrigé',
        targetCourts: ['TSA MAMOUDZOU', 'CA  AGEN'],
        today: TODAY,
      });

      expect(call.messages).toMatchObject([
        {
          fields: [
            { change: 'ADDED', field: 'TARGET_COURTS' },
            { change: 'ADDED', field: 'COMMENT' },
          ],
        },
      ]);
    });

    it('notes nothing when the courts read come back in another order', () => {
      const call = CallForApplications.from({
        document: null,
        ...specific,
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
        targetCourts: ['TJ  AUCH', 'CA  AGEN'],
      });

      call.update({ ...specific, actor: AGENT, targetCourts: ['CA  AGEN', 'TJ  AUCH'], today: TODAY });

      expect(call.messages).toEqual([]);
    });
  });

  describe('a general call', () => {
    it('targets no position nor court whatever is sent', () => {
      const call = CallForApplications.create({
        ...metadata,
        authorId: 'author',
        createdOn: new DateOnly(2026, 11, 25),
        knownCourts: KNOWN_COURTS,
        targetCourts: ['CA  AGEN'],
        guidelinesAdaptations: ['CA  AGEN'],
        targetPositions: ['COUNSELLOR'],
      });

      expect(call.messages).toMatchObject([
        { metadata: { guidelinesAdaptations: [], targetCourts: [], targetPositions: [] } },
      ]);
    });

    it('refuses a call that targets no type of court', () => {
      expect(() =>
        CallForApplications.create({
          ...NO_KNOWN_COURT,
          ...metadata,
          authorId: 'author',
          createdOn: new DateOnly(2026, 11, 25),
          targetCourtTypes: [],
        }),
      ).toThrow(MissingTargetCourtType);
    });

    it('keeps each type of court once in the order of the form', () => {
      const call = CallForApplications.create({
        ...NO_KNOWN_COURT,
        ...metadata,
        authorId: 'author',
        createdOn: new DateOnly(2026, 11, 25),
        targetCourtTypes: ['JUDICIAL_COURT', 'COURT_OF_APPEAL', 'JUDICIAL_COURT'],
      });

      expect(call.messages).toMatchObject([
        { metadata: { targetCourtTypes: ['COURT_OF_APPEAL', 'JUDICIAL_COURT'] } },
      ]);
    });

    it('keeps no type of court once it becomes another type of call', () => {
      const call = CallForApplications.create({
        ...NO_KNOWN_COURT,
        ...metadata,
        authorId: 'author',
        createdOn: new DateOnly(2026, 11, 25),
        targetPositions: ['COUNSELLOR'],
        type: 'CCASS',
      });

      expect(call.messages).toMatchObject([{ metadata: { targetCourtTypes: [] } }]);
    });

    it('sends its validated document back to draft once a type of court is unchecked', () => {
      const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
      const call = CallForApplications.from({
        ...metadata,
        ...dates,
        document: { isEdited: false, status: 'VALIDATED' },
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
      });

      call.update({
        ...NO_KNOWN_COURT,
        ...metadata,
        ...dates,
        actor: AGENT,
        targetCourtTypes: ['JUDICIAL_COURT'],
        today: TODAY,
      });

      expect(call.messages).toMatchObject([
        {
          documentBackToDraft: true,
          fields: [{ change: 'CHANGED', field: 'TARGET_COURT_TYPES' }],
          metadata: { targetCourtTypes: ['JUDICIAL_COURT'] },
        },
      ]);
    });
  });
});

describe('the changes of a list of courts', () => {
  const specific = {
    ...metadata,
    knownCourts: KNOWN_COURTS,
    targetCourtTypes: [],
    type: 'SPECIFIC',
  } as const;
  const updated = (before: string[], after: string[]) => {
    const call = CallForApplications.from({
      document: null,
      ...specific,
      hasApplications: false,
      id: 'call',
      status: 'UNPUBLISHED',
      targetCourts: before,
    });
    call.update({ ...specific, actor: AGENT, targetCourts: after, today: TODAY });
    return call.messages;
  };

  it.each([
    [['CA  AGEN'], ['CA  AGEN', 'TJ  AUCH'], 'ADDED'],
    [['CA  AGEN', 'TJ  AUCH'], ['CA  AGEN'], 'REMOVED'],
    [['CA  AGEN', 'TJ  AUCH'], ['CA  AGEN', 'TJ  CAHORS'], 'CHANGED'],
  ])('reads %j then %j as %s', (before, after, change) => {
    expect(updated(before, after)).toMatchObject([{ fields: [{ change, field: 'TARGET_COURTS' }] }]);
  });

  it('carries the courts added and removed for the journal', () => {
    expect(updated(['CA  AGEN', 'TJ  AUCH'], ['CA  AGEN', 'TJ  CAHORS'])).toMatchObject([
      { courts: { added: ['TJ  CAHORS'], removed: ['TJ  AUCH'] } },
    ]);
  });
});

describe('targetLabelOf', () => {
  it('lists the positions of a call for the Cour de cassation', () => {
    expect(
      targetLabelOf({
        targetCourts: [],
        targetCourtTypes: [],
        targetPositions: ['FIRST_PRESIDENT', 'COUNSELLOR'],
        type: 'CCASS',
      }),
    ).toBe('Premier président et Conseiller');
  });

  it.each([
    [['COURT_OF_APPEAL', 'JUDICIAL_COURT'], "Cours d'appel et tribunaux judiciaires"],
    [['COURT_OF_APPEAL'], "Cours d'appel"],
    [['JUDICIAL_COURT'], 'Tribunaux judiciaires'],
  ] as const)('names the types of courts %j of a general call as %j', (targetCourtTypes, label) => {
    expect(targetLabelOf({ targetCourts: [], targetCourtTypes, targetPositions: [], type: 'GENERAL' })).toBe(
      label,
    );
  });

  it('lists the courts of a specific call', () => {
    expect(
      targetLabelOf({
        targetCourts: [{ label: "Cour d'appel d'Agen" }, { label: "Tribunal judiciaire d'Auch" }],
        targetCourtTypes: [],
        targetPositions: [],
        type: 'SPECIFIC',
      }),
    ).toBe("Cour d'appel d'Agen et Tribunal judiciaire d'Auch");
  });

  it('names the first three courts and counts the others', () => {
    expect(
      targetLabelOf({
        targetCourts: ['A', 'B', 'C', 'D', 'E'].map((label) => ({ label })),
        targetCourtTypes: [],
        targetPositions: [],
        type: 'SPECIFIC',
      }),
    ).toBe('A, B, C et 2 autres');
  });

  it('names a fourth court rather than counting a single other', () => {
    expect(
      targetLabelOf({
        targetCourts: ['A', 'B', 'C', 'D'].map((label) => ({ label })),
        targetCourtTypes: [],
        targetPositions: [],
        type: 'SPECIFIC',
      }),
    ).toBe('A, B, C et D');
  });
});

describe('targetCourtOf', () => {
  it.each([
    ['CA', "Cour d'appel de Nancy", 'CA Nancy'],
    ['TJ', "Tribunal judiciaire d'Albi", 'TJ Albi'],
    ['TJ', 'Tribunal judiciaire de Saint-Nazaire', 'TJ Saint-Nazaire'],
    ['TJ', 'Tribunal judiciaire du Havre', 'TJ Le Havre'],
    ['TJ', 'Tribunal judiciaire de la Rochelle', 'TJ La Rochelle'],
    ['TJ', "Tribunal judiciaire des Sables d'Olonne", "TJ Les Sables d'Olonne"],
    ['TPI', 'Tribunal de première instance de Nouméa', 'TPI Nouméa'],
    ['TSA', "Tribunal supérieur d'appel de Saint-Pierre et Miquelon", 'TSA Saint-Pierre et Miquelon'],
    ['TJ', 'Tribunal judiciaire', 'Tribunal judiciaire'],
  ])('shortens %s "%s" into "%s"', (typeJur, libelle, shortLabel) => {
    expect(targetCourtOf({ codejur: 'court', libelle, typeJur, ville_jur: null }).shortLabel).toBe(
      shortLabel,
    );
  });
});

describe('targetCourtTypeOf', () => {
  it.each([
    ['CA', 'COURT_OF_APPEAL'],
    ['TSA', 'COURT_OF_APPEAL'],
    ['TJ', 'JUDICIAL_COURT'],
    ['TPI', 'JUDICIAL_COURT'],
  ])('groups a court of type %s under %s', (typeJur, type) => {
    expect(targetCourtTypeOf(typeJur)).toBe(type);
  });
});

describe('positionPrecisionLabelOf', () => {
  it.each([
    ['COUNSELLOR', 'Précision du poste profilé de conseiller'],
    ['AUDITOR_FIRST_GRADE', "Précision du poste profilé d'auditeur 1er grade"],
  ] as const)('names the precision of a profiled %s', (position, label) => {
    expect(positionPrecisionLabelOf(position)).toBe(label);
  });
});

describe('sortedCourts', () => {
  it('puts the courts of appeal first and then sorts each group by city', () => {
    const court = (codejur: string, typeJur: string, ville_jur: string) => ({
      codejur,
      libelle: null,
      typeJur,
      ville_jur,
    });

    expect(
      sortedCourts([
        court('TJ  AUCH', 'TJ', 'AUCH'),
        court('TSA SAINT PIERRE ET MIQUELON', 'TSA', 'SAINT PIERRE ET MIQUELON'),
        court('TPI NOUMEA', 'TPI', 'NOUMEA'),
        court('CA  AGEN', 'CA', 'AGEN'),
      ]).map(({ codejur }) => codejur),
    ).toEqual(['CA  AGEN', 'TSA SAINT PIERRE ET MIQUELON', 'TJ  AUCH', 'TPI NOUMEA']);
  });
});

describe('a type of court', () => {
  it.each([
    ['COURT_OF_APPEAL', "cours d'appel"],
    ['JUDICIAL_COURT', 'tribunaux judiciaires'],
  ] as const)('names %s within a sentence', (type, inSentence) => {
    expect(targetCourtTypeInSentenceOf(type)).toBe(inSentence);
  });
});

describe('the title of the page of a call', () => {
  it.each([
    [
      {
        courts: [],
        targetCourtTypes: ['COURT_OF_APPEAL', 'JUDICIAL_COURT'],
        targetPositions: [],
        type: 'GENERAL',
      },
      "Premier président de cour d'appel et président de tribunal judiciaire",
    ],
    [
      { courts: [], targetCourtTypes: ['JUDICIAL_COURT'], targetPositions: [], type: 'GENERAL' },
      'Président de tribunal judiciaire',
    ],
    [
      { courts: [{ typeJur: 'TJ' }], targetCourtTypes: [], targetPositions: [], type: 'SPECIFIC' },
      'Président de tribunal judiciaire',
    ],
    [
      {
        courts: [{ typeJur: 'TJ' }, { typeJur: 'CA' }, { typeJur: 'TJ' }],
        targetCourtTypes: [],
        targetPositions: [],
        type: 'SPECIFIC',
      },
      "Premier président de cour d'appel et président de tribunal judiciaire",
    ],
    [
      {
        courts: [{ typeJur: 'TSA' }, { typeJur: 'TPI' }],
        targetCourtTypes: [],
        targetPositions: [],
        type: 'SPECIFIC',
      },
      "Président de tribunal supérieur d'appel et président de tribunal de première instance",
    ],
    [
      { courts: [], targetCourtTypes: [], targetPositions: ['FIRST_PRESIDENT', 'COUNSELLOR'], type: 'CCASS' },
      'Premier président et conseiller',
    ],
    [
      { courts: [], targetCourtTypes: [], targetPositions: ['COUNSELLOR', 'FIRST_PRESIDENT'], type: 'CCASS' },
      'Premier président et conseiller',
    ],
  ] as const)('names the positions of %j as %j', (call, title) => {
    expect(callForApplicationsTitleOf(call)).toBe(title);
  });
});

describe('a change of a call', () => {
  it('asks for a confirmation only once the call is published', () => {
    expect(changeNeedsConfirmation({ status: 'PUBLISHED' })).toBe(true);
    expect(changeNeedsConfirmation({ status: 'UNPUBLISHED' })).toBe(false);
  });

  it.each([
    {
      allowed: false,
      before: new DateOnly(2026, 11, 20),
      publishedOn: new DateOnly(2026, 11, 24),
      status: 'PUBLISHED',
    },
    { allowed: false, before: TODAY, publishedOn: null, status: 'PUBLISHED' },
    { allowed: true, before: new DateOnly(2026, 11, 20), publishedOn: TODAY, status: 'PUBLISHED' },
    {
      allowed: true,
      before: new DateOnly(2026, 11, 25),
      publishedOn: new DateOnly(2026, 11, 30),
      status: 'PUBLISHED',
    },
    {
      allowed: true,
      before: new DateOnly(2026, 11, 20),
      publishedOn: new DateOnly(2026, 11, 24),
      status: 'UNPUBLISHED',
    },
  ] as const)(
    'keeps online a call the candidates see: $status from $before to $publishedOn',
    ({ allowed, before, publishedOn, status }) => {
      const change = () => ensureStaysOnline({ publishedOn: before, status }, publishedOn, TODAY);

      if (allowed) expect(change).not.toThrow();
      else expect(change).toThrow(OnlineCallPostponed);
    },
  );
});

describe('the applications of a call', () => {
  it.each([
    ['a published call', { hasApplications: false, status: 'PUBLISHED' }, true],
    ['an unpublished call that never received one', { hasApplications: false, status: 'UNPUBLISHED' }, false],
    ['an unpublished call that holds some', { hasApplications: true, status: 'UNPUBLISHED' }, true],
  ] as const)('decides whether to list those of %s', (_name, call, listed) => {
    expect(canListApplications(call)).toBe(listed);
  });
});

describe('a change of type', () => {
  it.each([
    ['a text edited by hand', { isEdited: true }, true],
    ['a text that follows the call', { isEdited: false }, false],
    ['no document', null, false],
  ] as const)('warns before it discards %s', (_text, document, warned) => {
    expect(typeChangeDiscardsText(document)).toBe(warned);
  });
});

describe('the deletion of a call', () => {
  const unpublished = { documentStatus: null, hasApplications: false, status: 'UNPUBLISHED' } as const;
  const published = { ...unpublished, status: 'PUBLISHED' } as const;

  it.each([
    ['an agent', 'an unpublished call', AGENT, unpublished, true],
    ['an agent', 'a published call', AGENT, published, false],
    ['an administrator', 'a published call', ADMIN, published, true],
    [
      'an administrator',
      'a call that received an application',
      ADMIN,
      { ...unpublished, hasApplications: true },
      false,
    ],
    [
      'an administrator',
      'a call whose document is validated',
      ADMIN,
      { ...unpublished, documentStatus: 'VALIDATED' },
      true,
    ],
    [
      'an administrator',
      'a call whose document the president signed',
      ADMIN,
      { ...unpublished, documentStatus: 'SIGNED' },
      true,
    ],
    [
      'an administrator',
      'a call published with its document',
      ADMIN,
      { ...published, documentStatus: 'PUBLISHED' },
      true,
    ],
  ] as const)('tells whether %s may delete %s', (_actor, _call, actor, call, allowed) => {
    expect(canDelete(call, actor)).toBe(allowed);
  });

  it('explains to an agent that a call which received an application stays', () => {
    expect(deletionRefusalOf({ ...unpublished, hasApplications: true }, AGENT)).toBe(
      CALL_WITH_APPLICATIONS_KEPT,
    );
  });
});

describe('the heading of the page of a call', () => {
  it.each([
    ['GENERAL', 'Appel à candidatures général'],
    ['SPECIFIC', 'Appel à candidatures spécifique'],
    ['CCASS', 'Appel à candidatures de la Cour de cassation'],
  ] as const)('names a %s call %j', (type, heading) => {
    expect(callForApplicationsHeadingOf(type)).toBe(heading);
  });
});

describe('the label of a call in the action log', () => {
  it('names it by its type and the time of its creation in Paris', () => {
    expect(
      callForApplicationsLogLabelOf({ createdAt: new Date('2026-12-09T23:32:00.000Z'), type: 'SPECIFIC' }),
    ).toBe('Appel à candidatures spécifique créé le 10/12/2026 à 00:32');
  });

  it('names a deleted call by the time of its creation only', () => {
    expect(deletedCallForApplicationsLogLabelOf({ createdAt: new Date('2026-12-09T14:32:00.000Z') })).toBe(
      'Appel à candidatures créé le 09/12/2026 à 15:32 (supprimé)',
    );
  });
});
