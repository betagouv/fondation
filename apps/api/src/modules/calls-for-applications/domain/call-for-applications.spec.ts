import { DateOnly } from '../../../utils/date-only';
import type { CourDeCassationPosition } from '../../shared/cour-de-cassation-position.enum';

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
  MissingTargetJuridiction,
  MissingTargetJuridictionType,
  MissingTargetPosition,
  OnlineCallPostponed,
  positionPrecisionLabelOf,
  PrecisionRepeated,
  PrecisionRequired,
  ProfiledPostRepeated,
  PublicationDatesChanged,
  PUBLICATION_DEADLINE_PASSED,
  PublicationRefused,
  publicationRefusalOf,
  PUBLISHED_CALL_KEPT,
  PublishedCallLocked,
  SignedDocumentLocked,
  SignedDocumentRequired,
  guidelinesAdaptationCheckRequired,
  sortedJuridictions,
  targetJuridictionTypeInSentenceOf,
  targetJuridictionOf,
  targetJuridictionTypeOf,
  targetLabelOf,
  typeChangeDiscardsText,
  typeChangeRefusalOf,
  TYPE_KEPT,
  TypeLocked,
  UnprofilablePosition,
  UntargetableJuridiction,
  VALIDATED_DOCUMENT_KEEPS_CALL,
  ValidatedDocumentLocked,
  type CallForApplicationsStatus,
  type KnownJuridiction,
  ChamberRequired,
  TargetPositionRepeated,
} from './call-for-applications';
import type { RequestedTargetPosition, TargetPosition } from './target-position';

const metadata = {
  comment: null,
  deadline: null,
  guidelinesAdaptations: [],
  publishedOn: null,
  targetJuridictions: [],
  targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
  targetPositions: [],
  type: 'GENERAL',
} as const;
const TODAY = new DateOnly(2026, 11, 23);

/** a post of the Cour de cassation named by its position unless told otherwise: a form sends it back as the call has it */
function post(position: CourDeCassationPosition, props: Partial<TargetPosition> = {}): TargetPosition {
  return {
    adaptsGuidelines: false,
    chamber: null,
    id: position,
    position,
    precision: null,
    profiled: false,
    profiledPostId: null,
    ...props,
  };
}
const NOTHING_KNOWN = { knownJuridictions: new Map<string, KnownJuridiction>(), knownProfiledPosts: [] };
/** the referential as the finder serves it: a removed juridiction stays known but no longer targetable */
const KNOWN_JURIDICTIONS = new Map<string, KnownJuridiction>([
  ['CA  AGEN', { targetable: true, type: 'COUR_D_APPEL' }],
  ['TJ  AUCH', { targetable: true, type: 'TRIBUNAL_JUDICIAIRE' }],
  ['TJ  CAHORS', { targetable: true, type: 'TRIBUNAL_JUDICIAIRE' }],
  ['TSA MAMOUDZOU', { targetable: false, type: 'COUR_D_APPEL' }],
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
        ...NOTHING_KNOWN,
        ...metadata,
        authorId: 'author',
        comment: '  Postes de présidents  ',
        createdOn,
      });

      expect(call.messages).toEqual([
        new CallForApplicationsCreated('author', createdOn, [], call.id, {
          ...metadata,
          comment: 'Postes de présidents',
        }),
      ]);
    });

    it('creates the call without a comment left with spaces only', () => {
      const call = CallForApplications.create({
        ...NOTHING_KNOWN,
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
          ...NOTHING_KNOWN,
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
        ...NOTHING_KNOWN,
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

      call.update({ ...NOTHING_KNOWN, ...changed, actor: AGENT, today: TODAY });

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
          [],
          'call',
          changed,
          { added: [], removed: [] },
          [],
          [],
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

      call.update({ ...NOTHING_KNOWN, ...metadata, actor: AGENT, comment: 'Postes créés', today: TODAY });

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

      call.update({ ...NOTHING_KNOWN, ...metadata, actor: AGENT, today: TODAY });

      expect(call.messages).toEqual([]);
    });

    it('refuses a deadline before the publication', () => {
      expect(() =>
        saved().update({
          ...NOTHING_KNOWN,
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
          ...NOTHING_KNOWN,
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
          ...NOTHING_KNOWN,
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
        document: { isEdited: false, isGenerated: true, status: 'PUBLISHED' },
        hasApplications: false,
        id: 'call',
        publishedOn: TODAY,
        status: 'PUBLISHED',
      });

      expect(() =>
        online.update({
          ...NOTHING_KNOWN,
          ...metadata,
          actor: ADMIN,
          deadline: new DateOnly(2027, 1, 15),
          today: TODAY,
        }),
      ).toThrow(DocumentDatesRequired);
    });

    it('keeps the dates the version signed without a generated document prints', () => {
      const online = CallForApplications.from({
        ...metadata,
        deadline: new DateOnly(2027, 1, 15),
        document: { isEdited: false, isGenerated: false, status: 'PUBLISHED' },
        hasApplications: false,
        id: 'call',
        publishedOn: TODAY,
        status: 'PUBLISHED',
      });

      expect(() =>
        online.update({ ...NOTHING_KNOWN, ...metadata, actor: ADMIN, publishedOn: TODAY, today: TODAY }),
      ).toThrow(DocumentDatesRequired);
    });

    it('refuses to change what the version signed without a generated document prints until it is removed', () => {
      const call = CallForApplications.from({
        ...metadata,
        deadline: new DateOnly(2027, 1, 15),
        publishedOn: new DateOnly(2026, 12, 7),
        document: { isEdited: false, isGenerated: false, status: 'SIGNED' },
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
      });

      expect(() =>
        call.update({
          ...NOTHING_KNOWN,
          ...metadata,
          actor: AGENT,
          deadline: new DateOnly(2027, 1, 20),
          publishedOn: new DateOnly(2026, 12, 7),
          today: TODAY,
        }),
      ).toThrow(SignedDocumentLocked);
    });

    it('lets an administrator change a published call', () => {
      const call = saved('PUBLISHED');

      call.update({ ...NOTHING_KNOWN, ...metadata, actor: ADMIN, comment: 'Corrigé', today: TODAY });

      expect(call.messages).toMatchObject([{ fields: [{ change: 'ADDED', field: 'COMMENT' }] }]);
    });

    describe('its type', () => {
      const toCourOfCassation = { targetPositions: [post('COUNSELLOR')], type: 'CCASS' } as const;

      it.each([
        ['a published call', 'PUBLISHED', false],
        ['an unpublished call that received an application', 'UNPUBLISHED', true],
      ] as const)('stays even for an administrator on %s', (_state, status, hasApplications) => {
        expect(() =>
          saved(status, hasApplications).update({
            ...NOTHING_KNOWN,
            ...metadata,
            ...toCourOfCassation,
            actor: ADMIN,
            today: TODAY,
          }),
        ).toThrow(TypeLocked);
      });

      it('changes while the call is neither published nor received an application', () => {
        const call = saved();

        call.update({ ...NOTHING_KNOWN, ...metadata, ...toCourOfCassation, actor: AGENT, today: TODAY });

        expect(call.messages).toMatchObject([
          {
            fields: [
              { field: 'TYPE', typeAfter: 'CCASS', typeBefore: 'GENERAL' },
              { field: 'TARGET_POSITIONS' },
            ],
          },
        ]);
      });

      it('lets an administrator change another field of a published call that received an application sending its type back', () => {
        const call = saved('PUBLISHED', true);

        call.update({ ...NOTHING_KNOWN, ...metadata, actor: ADMIN, comment: 'Corrigé', today: TODAY });

        expect(call.messages).toMatchObject([{ fields: [{ change: 'ADDED', field: 'COMMENT' }] }]);
      });

      it('tells an agent the call is published rather than that its type stays', () => {
        expect(() =>
          saved('PUBLISHED').update({
            ...NOTHING_KNOWN,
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
          document: { isEdited: false, isGenerated: true, status: 'VALIDATED' },
          hasApplications: false,
          id: 'call',
          status,
        });

        call.update({ ...NOTHING_KNOWN, ...metadata, ...dates, ...changed, actor, today: TODAY });

        expect(call.messages).toMatchObject([{ documentBackToDraft }]);
      },
    );

    describe('once the president signed the document', () => {
      const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
      const signed = (status: CallForApplicationsStatus) =>
        CallForApplications.from({
          ...metadata,
          ...dates,
          document: { isEdited: false, isGenerated: true, status: 'SIGNED' },
          hasApplications: false,
          id: 'call',
          status,
        });

      it('refuses to change what the document prints since the signed version would no longer be its text', () => {
        const call = signed('UNPUBLISHED');

        expect(() =>
          call.update({
            ...NOTHING_KNOWN,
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
          ...NOTHING_KNOWN,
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
          document: { isEdited: false, isGenerated: true, status: 'PUBLISHED' },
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

          call.update({ ...NOTHING_KNOWN, ...metadata, ...dates, ...changed, actor: ADMIN, today: TODAY });

          expect(call.messages).toMatchObject([
            { documentBackToDraft: signedAgain, signedVersionOutdated: signedAgain },
          ]);
        },
      );

      it('outdates the signed version of a call signed without a generated document but has no document to bring back to draft', () => {
        const call = CallForApplications.from({
          ...metadata,
          ...dates,
          document: { isEdited: false, isGenerated: false, status: 'PUBLISHED' },
          hasApplications: false,
          id: 'call',
          status: 'PUBLISHED',
        });

        call.update({
          ...NOTHING_KNOWN,
          ...metadata,
          ...dates,
          actor: ADMIN,
          deadline: new DateOnly(2027, 1, 20),
          today: TODAY,
        });

        expect(call.messages).toMatchObject([{ documentBackToDraft: false, signedVersionOutdated: true }]);
      });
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
          document: { isEdited: true, isGenerated: true, status: 'DRAFT' },
          hasApplications: false,
          id: 'call',
          status: 'UNPUBLISHED',
        });

        call.update({ ...NOTHING_KNOWN, ...metadata, ...dates, ...changed, actor: AGENT, today: TODAY });

        expect(call.messages).toMatchObject([{ editedText }]);
      },
    );

    it('discards a text edited by hand for the template of another type and says so in the history', () => {
      const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
      const call = CallForApplications.from({
        ...metadata,
        ...dates,
        document: { isEdited: true, isGenerated: true, status: 'DRAFT' },
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
      });

      call.update({
        ...NOTHING_KNOWN,
        ...metadata,
        ...dates,
        actor: AGENT,
        targetPositions: [post('COUNSELLOR')],
        today: TODAY,
        type: 'CCASS',
      });

      expect(call.messages).toMatchObject([
        {
          editedText: 'DISCARDED',
          fields: [
            { field: 'TYPE' },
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
        document: { isEdited: false, isGenerated: true, status: 'DRAFT' },
        hasApplications: false,
        id: 'call',
        publishedOn: new DateOnly(2026, 12, 7),
        status: 'UNPUBLISHED',
      });

      expect(() =>
        call.update({
          ...NOTHING_KNOWN,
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
      { adaptations: [], adapts: false, reminds: false, type: 'GENERAL' },
      { adaptations: [], adapts: false, reminds: true, type: 'SPECIFIC' },
      { adaptations: ['TJ  AUCH'], adapts: false, reminds: false, type: 'SPECIFIC' },
      { adaptations: [], adapts: false, reminds: true, type: 'CCASS' },
      { adaptations: [], adapts: true, reminds: false, type: 'CCASS' },
    ] as const)(
      'reminds a $type call adapting $adaptations and a post adapting: $adapts => $reminds',
      ({ adaptations, adapts, reminds, type }) => {
        expect(
          guidelinesAdaptationCheckRequired({
            guidelinesAdaptations: adaptations,
            targetPositions: [post('COUNSELLOR', { adaptsGuidelines: adapts })],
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
        document: documentStatus && { isEdited: false, isGenerated: true, status: documentStatus },
        hasApplications: false,
        id: 'call',
        publishedOn: PUBLISHED_ON,
        status,
      });
    const confirmed = { actor: AGENT, deadline: DEADLINE, publishedOn: PUBLISHED_ON, today: TODAY };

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
        canPublish(
          {
            deadline: DEADLINE,
            documentStatus: 'SIGNED',
            publishedOn: PUBLISHED_ON,
            status: 'UNPUBLISHED',
            ...missing,
          },
          TODAY,
        ),
      ).toBe(false);
    });

    it.each([
      ['on its deadline', DEADLINE, true],
      ['the day after its deadline', DateOnly.fromString('2027-02-02', 'yyyy-MM-dd'), false],
    ] as const)('tells whether a signed call can be published %s', (_day, today, allowed) => {
      expect(
        canPublish(
          { deadline: DEADLINE, documentStatus: 'SIGNED', publishedOn: PUBLISHED_ON, status: 'UNPUBLISHED' },
          today,
        ),
      ).toBe(allowed);
    });

    it.each([
      ['a signed call on its deadline', 'SIGNED', DEADLINE, null],
      [
        'a signed call the day after its deadline',
        'SIGNED',
        DateOnly.fromString('2027-02-02', 'yyyy-MM-dd'),
        PUBLICATION_DEADLINE_PASSED,
      ],
      [
        'a validated call the day after its deadline',
        'VALIDATED',
        DateOnly.fromString('2027-02-02', 'yyyy-MM-dd'),
        null,
      ],
    ] as const)('explains why %s cannot be published', (_call, documentStatus, today, refusal) => {
      expect(
        publicationRefusalOf(
          { deadline: DEADLINE, documentStatus, publishedOn: PUBLISHED_ON, status: 'UNPUBLISHED' },
          today,
        ),
      ).toBe(refusal);
    });

    it('refuses a signed call past its deadline since it could no longer receive applications', () => {
      const today = DateOnly.fromString('2027-02-02', 'yyyy-MM-dd');

      expect(() => dated('UNPUBLISHED', 'SIGNED').publish({ ...confirmed, today })).toThrow(
        new PublicationRefused(PUBLICATION_DEADLINE_PASSED),
      );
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
        document: { isEdited: false, isGenerated: true, status: 'VALIDATED' },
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
      targetJuridictionTypes: [],
      type: 'CCASS',
    } as const;
    const savedWith = (targetPositions: readonly TargetPosition[]) =>
      CallForApplications.from({
        document: null,
        ...ccass,
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
        targetPositions,
      });
    const updating = (targetPositions: readonly RequestedTargetPosition[]) => ({
      ...NOTHING_KNOWN,
      ...ccass,
      actor: AGENT,
      targetPositions,
      today: TODAY,
    });

    it('refuses a call that targets no post', () => {
      expect(() => CallForApplications.create({ ...NOTHING_KNOWN, ...ccass, targetPositions: [] })).toThrow(
        MissingTargetPosition,
      );
    });

    it('sorts the posts by the hierarchy then the chambers with the post not profiled before the profiled ones', () => {
      const call = CallForApplications.create({
        ...NOTHING_KNOWN,
        ...ccass,
        targetPositions: [
          post('COUNSELLOR', { profiled: true }),
          post('CHAMBER_PRESIDENT', { chamber: 'SOCIAL' }),
          post('COUNSELLOR'),
          post('CHAMBER_PRESIDENT', { chamber: 'FIRST_CIVIL' }),
          post('FIRST_PRESIDENT'),
        ],
      });

      expect(call.messages).toMatchObject([
        {
          metadata: {
            targetPositions: [
              { position: 'FIRST_PRESIDENT' },
              { chamber: 'FIRST_CIVIL', position: 'CHAMBER_PRESIDENT' },
              { chamber: 'SOCIAL', position: 'CHAMBER_PRESIDENT' },
              { position: 'COUNSELLOR', profiled: false },
              { position: 'COUNSELLOR', profiled: true },
            ],
          },
        },
      ]);
    });

    it.each([
      ['the first president', [post('FIRST_PRESIDENT'), post('FIRST_PRESIDENT', { id: 'other' })]],
      [
        'the president of a chamber',
        [
          post('CHAMBER_PRESIDENT', { chamber: 'SOCIAL' }),
          post('CHAMBER_PRESIDENT', { chamber: 'SOCIAL', id: 'other' }),
        ],
      ],
      ['a post not profiled', [post('COUNSELLOR'), post('COUNSELLOR', { id: 'other' })]],
    ])('refuses %s twice', (_, targetPositions) => {
      expect(() => CallForApplications.create({ ...NOTHING_KNOWN, ...ccass, targetPositions })).toThrow(
        TargetPositionRepeated,
      );
    });

    it('refuses two profiled posts of a position with the same precision whatever its case and its spaces', () => {
      expect(() =>
        CallForApplications.create({
          ...NOTHING_KNOWN,
          ...ccass,
          targetPositions: [
            post('AUDITOR_FIRST_GRADE', { precision: 'Affecté au SDER', profiled: true }),
            post('AUDITOR_FIRST_GRADE', { id: 'other', precision: ' affecté au SDER ', profiled: true }),
          ],
        }),
      ).toThrow(PrecisionRepeated);
    });

    it.each([
      [
        'two profiled posts of a position still without a precision',
        [post('COUNSELLOR', { profiled: true }), post('COUNSELLOR', { id: 'other', profiled: true })],
      ],
      [
        'a precision shared by two positions',
        [
          post('AUDITOR_FIRST_GRADE', { precision: 'affecté au SDER', profiled: true }),
          post('AUDITOR_SECOND_GRADE', { precision: 'affecté au SDER', profiled: true }),
        ],
      ],
    ])('accepts %s', (_, targetPositions) => {
      expect(() => CallForApplications.create({ ...NOTHING_KNOWN, ...ccass, targetPositions })).not.toThrow();
    });

    it('refuses a profiled post named by two lines', () => {
      expect(() =>
        CallForApplications.create({
          ...NOTHING_KNOWN,
          ...ccass,
          targetPositions: [
            post('COUNSELLOR', { precision: 'SRI', profiled: true, profiledPostId: 'sri' }),
            post('COUNSELLOR', { id: 'other', precision: 'SCD', profiled: true, profiledPostId: 'sri' }),
          ],
        }),
      ).toThrow(ProfiledPostRepeated);
    });

    it('forgets the profiled post of a line no longer profiled', () => {
      const call = CallForApplications.create({
        ...NOTHING_KNOWN,
        ...ccass,
        targetPositions: [post('COUNSELLOR', { profiledPostId: 'sri' })],
      });

      expect(call.messages).toMatchObject([
        { metadata: { targetPositions: [{ profiled: false, profiledPostId: null }] } },
      ]);
    });

    it('targets several profiled posts of a position beside its post not profiled', () => {
      const call = CallForApplications.create({
        ...NOTHING_KNOWN,
        ...ccass,
        targetPositions: [
          post('COUNSELLOR'),
          post('COUNSELLOR', { id: 'sri', precision: 'SRI', profiled: true }),
          post('COUNSELLOR', { id: 'scd', precision: 'SCD', profiled: true }),
        ],
      });

      expect(call.messages).toMatchObject([
        {
          metadata: {
            targetPositions: [
              { profiled: false },
              { precision: 'SRI', profiled: true },
              { precision: 'SCD', profiled: true },
            ],
          },
        },
      ]);
    });

    it('refuses a chamber president without a chamber', () => {
      expect(() =>
        CallForApplications.create({
          ...NOTHING_KNOWN,
          ...ccass,
          targetPositions: [post('CHAMBER_PRESIDENT')],
        }),
      ).toThrow(ChamberRequired);
    });

    it('drops the chamber of another position and the precision of a post not profiled', () => {
      const call = CallForApplications.create({
        ...NOTHING_KNOWN,
        ...ccass,
        targetPositions: [post('COUNSELLOR', { chamber: 'SOCIAL', precision: 'SRI' })],
      });

      expect(call.messages).toMatchObject([
        { metadata: { targetPositions: [{ chamber: null, precision: null }] } },
      ]);
    });

    it('notes nothing when the posts read come back in another order', () => {
      const call = savedWith([post('COUNSELLOR'), post('FIRST_PRESIDENT')]);

      call.update(updating([post('FIRST_PRESIDENT'), post('COUNSELLOR')]));

      expect(call.messages).toEqual([]);
    });

    it('names the period before the posts as the form does', () => {
      const call = savedWith([post('COUNSELLOR')]);

      call.update({
        ...updating([post('COUNSELLOR'), post('FIRST_PRESIDENT')]),
        publishedOn: new DateOnly(2026, 12, 1),
      });

      expect(call.messages).toMatchObject([
        { fields: [{ field: 'PUBLISHED_ON' }, { field: 'TARGET_POSITIONS' }] },
      ]);
    });

    it('names the posts an update changed', () => {
      const call = savedWith([post('COUNSELLOR')]);

      call.update(updating([post('COUNSELLOR'), post('CHAMBER_PRESIDENT', { chamber: 'SOCIAL' })]));

      expect(call.messages).toMatchObject([{ fields: [{ change: 'ADDED', field: 'TARGET_POSITIONS' }] }]);
    });

    describe('the id of a post its applications name', () => {
      it('stays while the post changes only its precision or its adaptation', () => {
        const call = savedWith([post('COUNSELLOR', { precision: 'SRI', profiled: true })]);

        call.update(
          updating([post('COUNSELLOR', { adaptsGuidelines: true, precision: 'SCD', profiled: true })]),
        );

        expect(call.messages).toMatchObject([
          { metadata: { targetPositions: [{ id: 'COUNSELLOR' }] }, positions: { added: [], removed: [] } },
        ]);
      });

      it.each([
        ['another chamber', post('CHAMBER_PRESIDENT', { chamber: 'SOCIAL' }), { chamber: 'CRIMINAL' }],
        ['profiled', post('COUNSELLOR'), { profiled: true }],
        ['no longer profiled', post('COUNSELLOR', { profiled: true }), { profiled: false }],
      ] as const)('changes once the post becomes %s: it is another post', (_, before, change) => {
        const call = savedWith([before]);

        call.update(updating([{ ...before, ...change }]));

        const [updated] = call.messages as [CallForApplicationsUpdated];
        expect(updated.metadata.targetPositions[0]!.id).not.toBe(before.id);
        expect(updated.positions).toMatchObject({ added: [change], removed: [{ id: before.id }] });
      });

      it('comes back to a post not profiled the form removed then added again without it', () => {
        const call = savedWith([post('CHAMBER_PRESIDENT', { chamber: 'SOCIAL' })]);

        call.update(
          updating([
            { ...post('CHAMBER_PRESIDENT', { adaptsGuidelines: true, chamber: 'SOCIAL' }), id: null },
          ]),
        );

        expect(call.messages).toMatchObject([
          {
            metadata: { targetPositions: [{ id: 'CHAMBER_PRESIDENT' }] },
            positions: { added: [], removed: [] },
          },
        ]);
      });

      it('changes for a profiled post the form removed then added again without it', () => {
        const before = post('COUNSELLOR', { precision: 'SRI', profiled: true });
        const call = savedWith([before]);

        call.update(updating([{ ...before, id: null, precision: 'SCD' }]));

        const [updated] = call.messages as [CallForApplicationsUpdated];
        expect(updated.metadata.targetPositions[0]!.id).not.toBe(before.id);
        expect(updated.positions).toMatchObject({
          added: [{ precision: 'SCD' }],
          removed: [{ id: before.id }],
        });
      });

      it('is given once when the form sends it twice', () => {
        const call = savedWith([post('COUNSELLOR', { profiled: true })]);

        call.update(
          updating([
            post('COUNSELLOR', { precision: 'SRI', profiled: true }),
            post('COUNSELLOR', { precision: 'SCD', profiled: true }),
          ]),
        );

        const [updated] = call.messages as [CallForApplicationsUpdated];
        expect(new Set(updated.metadata.targetPositions.map(({ id }) => id)).size).toBe(2);
      });
    });

    it('carries the posts added to the adaptation and removed from it for the journal', () => {
      const call = savedWith([post('COUNSELLOR', { adaptsGuidelines: true }), post('AUDITOR_FIRST_GRADE')]);

      call.update(updating([post('COUNSELLOR'), post('AUDITOR_FIRST_GRADE', { adaptsGuidelines: true })]));

      expect(call.messages).toMatchObject([
        {
          adaptedPositions: {
            added: [{ position: 'AUDITOR_FIRST_GRADE' }],
            removed: [{ position: 'COUNSELLOR' }],
          },
          fields: [{ change: 'CHANGED', field: 'GUIDELINES_ADAPTATION' }],
        },
      ]);
    });

    describe('a profiled post', () => {
      const SRI = 'chargé de mission à la première présidence, chef du service des relations internationales';

      it('keeps its precision without the surrounding spaces', () => {
        const call = CallForApplications.create({
          ...NOTHING_KNOWN,
          ...ccass,
          targetPositions: [
            post('REFERENDARY_COUNSELLOR', { precision: '  ', profiled: true }),
            post('AUDITOR_FIRST_GRADE', { precision: ` ${SRI} `, profiled: true }),
          ],
        });

        expect(call.messages).toMatchObject([
          {
            metadata: {
              targetPositions: [
                { position: 'REFERENDARY_COUNSELLOR', precision: null },
                { position: 'AUDITOR_FIRST_GRADE', precision: SRI },
              ],
            },
          },
        ]);
      });

      describe('with a document that prints the precisions', () => {
        const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
        const SAVED = [
          post('COUNSELLOR', { precision: SRI, profiled: true }),
          post('REFERENDARY_COUNSELLOR'),
        ];
        const printed = (isEdited = false, targetPositions = SAVED) =>
          CallForApplications.from({
            ...ccass,
            ...dates,
            document: { isEdited, isGenerated: true, status: 'DRAFT' },
            hasApplications: false,
            id: 'call',
            status: 'UNPUBLISHED',
            targetPositions,
          });
        const profiling = (counsellor: string | null, referendary: string | null) => ({
          ...updating([
            post('COUNSELLOR', { precision: counsellor, profiled: true }),
            post('REFERENDARY_COUNSELLOR', { precision: referendary, profiled: true }),
          ]),
          ...dates,
        });

        it.each([
          ['a post newly profiled without its precision', SRI, null],
          ['an emptied precision', ' ', SRI],
        ])('refuses %s', (_, counsellor, referendary) => {
          expect(() => printed().update(profiling(counsellor, referendary))).toThrow(PrecisionRequired);
        });

        it('profiles a new post with its precision', () => {
          expect(() => printed().update(profiling(SRI, SRI))).not.toThrow();
        });

        it.each([
          ['a post', [...SAVED, post('AUDITOR_FIRST_GRADE')]],
          ['a profiled post', [post('COUNSELLOR'), SAVED[1]!]],
          ['a precision', [{ ...SAVED[0]!, precision: 'Autre précision' }, SAVED[1]!]],
          ['an adapted post', [{ ...SAVED[0]!, adaptsGuidelines: true }, SAVED[1]!]],
        ] as const)('outdates a text edited by hand once %s changes', (_, targetPositions) => {
          const call = printed(true);

          call.update({ ...updating(targetPositions), ...dates });

          expect(call.messages).toMatchObject([{ editedText: 'OUTDATED' }]);
        });

        it('notes a line that picks another profiled post with the same precision but keeps the document', () => {
          const call = printed(true);

          call.update({ ...updating([{ ...SAVED[0]!, profiledPostId: 'sri' }, SAVED[1]!]), ...dates });

          expect(call.messages).toMatchObject([
            {
              documentBackToDraft: false,
              editedText: 'KEPT',
              fields: [{ change: 'CHANGED', field: 'PROFILED_POST' }],
              profiledPosts: [{ id: SAVED[0]!.id, profiledPostId: 'sri' }],
            },
          ]);
        });

        it('changes nothing for a line that leaves its profiled post for a new one its precision names again', () => {
          const linked = [{ ...SAVED[0]!, profiledPostId: 'sri' }, SAVED[1]!];
          const call = printed(false, linked);

          call.update({
            ...updating([{ ...linked[0]!, profiledPostId: null }, SAVED[1]!]),
            ...dates,
            knownProfiledPosts: [{ id: 'sri', position: 'COUNSELLOR', precision: SRI }],
          });

          expect(call.messages).toEqual([]);
        });

        it('notes a line that leaves its profiled post for a new one no known post precision names', () => {
          const linked = [{ ...SAVED[0]!, profiledPostId: 'sri' }, SAVED[1]!];
          const call = printed(false, linked);

          call.update({ ...updating([{ ...linked[0]!, profiledPostId: null }, SAVED[1]!]), ...dates });

          expect(call.messages).toMatchObject([
            {
              fields: [{ change: 'CHANGED', field: 'PROFILED_POST' }],
              profiledPosts: [{ profiledPostId: null }],
            },
          ]);
        });
      });

      it('refuses to profile a position other than an auditor or a counsellor', () => {
        expect(() =>
          CallForApplications.create({
            ...NOTHING_KNOWN,
            ...ccass,
            targetPositions: [post('CHAMBER_PRESIDENT', { chamber: 'SOCIAL', profiled: true })],
          }),
        ).toThrow(UnprofilablePosition);
      });

      it('notes a post profiled or no longer as another post with the precision typed while profiling', () => {
        const call = savedWith([post('COUNSELLOR', { profiled: true }), post('REFERENDARY_COUNSELLOR')]);

        call.update(
          updating([post('COUNSELLOR'), post('REFERENDARY_COUNSELLOR', { precision: SRI, profiled: true })]),
        );

        expect(call.messages).toMatchObject([
          {
            fields: [
              { change: 'CHANGED', field: 'TARGET_POSITIONS' },
              { change: 'CHANGED', field: 'POSITION_PRECISION' },
            ],
            positions: {
              added: [
                { position: 'COUNSELLOR', profiled: false },
                { position: 'REFERENDARY_COUNSELLOR', profiled: true },
              ],
              removed: [
                { position: 'COUNSELLOR', profiled: true },
                { position: 'REFERENDARY_COUNSELLOR', profiled: false },
              ],
            },
            precisions: [{ change: 'ADDED', line: { position: 'REFERENDARY_COUNSELLOR' } }],
          },
        ]);
      });

      it.each([
        {
          after: [SRI, null],
          before: [null, null],
          precisions: [{ change: 'ADDED', line: { position: 'COUNSELLOR' } }],
        },
        {
          after: [null, null],
          before: [SRI, null],
          precisions: [{ change: 'REMOVED', line: { position: 'COUNSELLOR' } }],
        },
        {
          after: ['affecté au service de documentation', null],
          before: [SRI, null],
          precisions: [{ change: 'CHANGED', line: { position: 'COUNSELLOR' } }],
        },
        {
          after: [SRI, null],
          before: [null, SRI],
          precisions: [
            { change: 'ADDED', line: { position: 'COUNSELLOR' } },
            { change: 'REMOVED', line: { position: 'REFERENDARY_COUNSELLOR' } },
          ],
        },
      ] as const)(
        'notes the precision of each post from $before to $after',
        ({ after, before, precisions }) => {
          const profiledOf = ([counsellor, referendary]: readonly [string | null, string | null]) => [
            post('COUNSELLOR', { precision: counsellor, profiled: true }),
            post('REFERENDARY_COUNSELLOR', { precision: referendary, profiled: true }),
          ];
          const call = savedWith(profiledOf(before));

          call.update(updating(profiledOf(after)));

          expect(call.messages).toMatchObject([
            { fields: [{ change: 'CHANGED', field: 'POSITION_PRECISION' }], precisions },
          ]);
        },
      );

      it('notes only the precision changed among two profiled posts of a position', () => {
        const counsellors = (first: string) => [
          post('COUNSELLOR', { id: 'counsellor-1', precision: first, profiled: true }),
          post('COUNSELLOR', { id: 'counsellor-2', precision: SRI, profiled: true }),
        ];
        const call = savedWith(counsellors('affecté au service de documentation'));

        call.update(updating(counsellors('chargé de mission')));

        expect(call.messages).toMatchObject([
          { precisions: [{ change: 'CHANGED', line: { id: 'counsellor-1' } }] },
        ]);
      });

      it('keeps the profiled post of a line a page sends without it', () => {
        const { profiledPostId: _, ...sent } = post('COUNSELLOR', { precision: SRI, profiled: true });
        const call = savedWith([
          post('COUNSELLOR', { precision: SRI, profiled: true, profiledPostId: 'sri' }),
        ]);

        call.update(updating([{ ...sent, adaptsGuidelines: true }]));

        expect(call.messages).toMatchObject([
          { metadata: { targetPositions: [{ profiledPostId: 'sri' }] }, profiledPosts: [] },
        ]);
      });
    });
  });

  describe('a specific call', () => {
    const specific = {
      ...metadata,
      authorId: 'author',
      createdOn: new DateOnly(2026, 11, 26),
      knownJuridictions: KNOWN_JURIDICTIONS,
      knownProfiledPosts: [],
      targetJuridictionTypes: [],
      type: 'SPECIFIC',
    } as const;

    it('keeps an adaptation of the guidelines only for a juridiction the call targets', () => {
      const call = CallForApplications.create({
        ...specific,
        guidelinesAdaptations: ['TJ  AUCH', 'CA  AGEN', 'TJ  AUCH'],
        targetJuridictions: ['TJ  AUCH'],
      });

      expect(call.messages).toMatchObject([{ metadata: { guidelinesAdaptations: ['TJ  AUCH'] } }]);
    });

    it('carries the juridictions added to the adaptation and removed from it for the journal', () => {
      const call = CallForApplications.from({
        document: null,
        ...specific,
        guidelinesAdaptations: ['CA  AGEN'],
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
        targetJuridictions: ['CA  AGEN', 'TJ  AUCH'],
      });

      call.update({
        ...specific,
        actor: AGENT,
        guidelinesAdaptations: ['TJ  AUCH'],
        targetJuridictions: ['CA  AGEN', 'TJ  AUCH'],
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
      ['the juridictions', { guidelinesAdaptations: [], targetJuridictions: ['TJ  AUCH', 'TJ  CAHORS'] }],
      ['the adaptation', { guidelinesAdaptations: ['TJ  AUCH'], targetJuridictions: ['TJ  AUCH'] }],
    ] as const)('marks a text edited by hand outdated once %s it prints change', (_, changed) => {
      const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
      const call = CallForApplications.from({
        ...specific,
        ...dates,
        document: { isEdited: true, isGenerated: true, status: 'DRAFT' },
        guidelinesAdaptations: [],
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
        targetJuridictions: ['TJ  AUCH'],
      });

      call.update({ ...specific, ...dates, ...changed, actor: AGENT, today: TODAY });

      expect(call.messages).toMatchObject([{ editedText: 'OUTDATED' }]);
    });

    it('drops from the adaptation a juridiction removed from the targets', () => {
      const call = CallForApplications.from({
        document: null,
        ...specific,
        guidelinesAdaptations: ['CA  AGEN'],
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
        targetJuridictions: ['CA  AGEN', 'TJ  AUCH'],
      });

      call.update({
        ...specific,
        actor: AGENT,
        guidelinesAdaptations: ['CA  AGEN'],
        targetJuridictions: ['TJ  AUCH'],
        today: TODAY,
      });

      expect(call.messages).toMatchObject([
        {
          adaptations: { added: [], removed: ['CA  AGEN'] },
          fields: [
            { change: 'REMOVED', field: 'TARGET_JURIDICTIONS' },
            { change: 'REMOVED', field: 'GUIDELINES_ADAPTATION' },
          ],
          metadata: { guidelinesAdaptations: [] },
        },
      ]);
    });

    it('refuses a call that targets no juridiction', () => {
      expect(() => CallForApplications.create({ ...specific, targetJuridictions: [] })).toThrow(
        MissingTargetJuridiction,
      );
    });

    it('refuses a juridiction that a call cannot target', () => {
      expect(() =>
        CallForApplications.create({ ...specific, targetJuridictions: ['CA  AGEN', 'TGI AUCH'] }),
      ).toThrow(UntargetableJuridiction);
    });

    it('keeps each juridiction once', () => {
      const call = CallForApplications.create({
        ...specific,
        targetJuridictions: ['TJ  AUCH', 'CA  AGEN', 'TJ  AUCH'],
      });

      expect(call.messages).toMatchObject([{ metadata: { targetJuridictions: ['CA  AGEN', 'TJ  AUCH'] } }]);
    });

    it('keeps a juridiction removed since the call targeted it', () => {
      const call = CallForApplications.from({
        document: null,
        ...specific,
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
        targetJuridictions: ['TSA MAMOUDZOU'],
      });

      call.update({
        ...specific,
        actor: AGENT,
        comment: 'Corrigé',
        targetJuridictions: ['TSA MAMOUDZOU', 'CA  AGEN'],
        today: TODAY,
      });

      expect(call.messages).toMatchObject([
        {
          fields: [
            { change: 'ADDED', field: 'TARGET_JURIDICTIONS' },
            { change: 'ADDED', field: 'COMMENT' },
          ],
        },
      ]);
    });

    it('notes nothing when the juridictions read come back in another order', () => {
      const call = CallForApplications.from({
        document: null,
        ...specific,
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
        targetJuridictions: ['TJ  AUCH', 'CA  AGEN'],
      });

      call.update({ ...specific, actor: AGENT, targetJuridictions: ['CA  AGEN', 'TJ  AUCH'], today: TODAY });

      expect(call.messages).toEqual([]);
    });
  });

  describe('a general call', () => {
    it('targets no position nor juridiction whatever is sent', () => {
      const call = CallForApplications.create({
        ...metadata,
        authorId: 'author',
        createdOn: new DateOnly(2026, 11, 25),
        knownJuridictions: KNOWN_JURIDICTIONS,
        knownProfiledPosts: [],
        targetJuridictions: ['CA  AGEN'],
        guidelinesAdaptations: ['CA  AGEN'],
        targetPositions: [post('COUNSELLOR')],
      });

      expect(call.messages).toMatchObject([
        { metadata: { guidelinesAdaptations: [], targetJuridictions: [], targetPositions: [] } },
      ]);
    });

    it('refuses a call that targets no type of juridiction', () => {
      expect(() =>
        CallForApplications.create({
          ...NOTHING_KNOWN,
          ...metadata,
          authorId: 'author',
          createdOn: new DateOnly(2026, 11, 25),
          targetJuridictionTypes: [],
        }),
      ).toThrow(MissingTargetJuridictionType);
    });

    it('keeps each type of juridiction once in the order of the form', () => {
      const call = CallForApplications.create({
        ...NOTHING_KNOWN,
        ...metadata,
        authorId: 'author',
        createdOn: new DateOnly(2026, 11, 25),
        targetJuridictionTypes: ['TRIBUNAL_JUDICIAIRE', 'COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
      });

      expect(call.messages).toMatchObject([
        { metadata: { targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'] } },
      ]);
    });

    it('keeps no type of juridiction once it becomes another type of call', () => {
      const call = CallForApplications.create({
        ...NOTHING_KNOWN,
        ...metadata,
        authorId: 'author',
        createdOn: new DateOnly(2026, 11, 25),
        targetPositions: [post('COUNSELLOR')],
        type: 'CCASS',
      });

      expect(call.messages).toMatchObject([{ metadata: { targetJuridictionTypes: [] } }]);
    });

    it('sends its validated document back to draft once a type of juridiction is unchecked', () => {
      const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
      const call = CallForApplications.from({
        ...metadata,
        ...dates,
        document: { isEdited: false, isGenerated: true, status: 'VALIDATED' },
        hasApplications: false,
        id: 'call',
        status: 'UNPUBLISHED',
      });

      call.update({
        ...NOTHING_KNOWN,
        ...metadata,
        ...dates,
        actor: AGENT,
        targetJuridictionTypes: ['TRIBUNAL_JUDICIAIRE'],
        today: TODAY,
      });

      expect(call.messages).toMatchObject([
        {
          documentBackToDraft: true,
          fields: [{ change: 'CHANGED', field: 'TARGET_JURIDICTION_TYPES' }],
          metadata: { targetJuridictionTypes: ['TRIBUNAL_JUDICIAIRE'] },
        },
      ]);
    });
  });
});

describe('the changes of a list of juridictions', () => {
  const specific = {
    ...metadata,
    knownJuridictions: KNOWN_JURIDICTIONS,
    knownProfiledPosts: [],
    targetJuridictionTypes: [],
    type: 'SPECIFIC',
  } as const;
  const updated = (before: string[], after: string[]) => {
    const call = CallForApplications.from({
      document: null,
      ...specific,
      hasApplications: false,
      id: 'call',
      status: 'UNPUBLISHED',
      targetJuridictions: before,
    });
    call.update({ ...specific, actor: AGENT, targetJuridictions: after, today: TODAY });
    return call.messages;
  };

  it.each([
    [['CA  AGEN'], ['CA  AGEN', 'TJ  AUCH'], 'ADDED'],
    [['CA  AGEN', 'TJ  AUCH'], ['CA  AGEN'], 'REMOVED'],
    [['CA  AGEN', 'TJ  AUCH'], ['CA  AGEN', 'TJ  CAHORS'], 'CHANGED'],
  ])('reads %j then %j as %s', (before, after, change) => {
    expect(updated(before, after)).toMatchObject([{ fields: [{ change, field: 'TARGET_JURIDICTIONS' }] }]);
  });

  it('carries the juridictions added and removed for the journal', () => {
    expect(updated(['CA  AGEN', 'TJ  AUCH'], ['CA  AGEN', 'TJ  CAHORS'])).toMatchObject([
      { juridictions: { added: ['TJ  CAHORS'], removed: ['TJ  AUCH'] } },
    ]);
  });
});

describe('targetLabelOf', () => {
  it('lists the posts of a call for the Cour de cassation in their order', () => {
    expect(
      targetLabelOf({
        targetJuridictions: [],
        targetJuridictionTypes: [],
        targetPositions: [
          post('COUNSELLOR', { profiled: true }),
          post('CHAMBER_PRESIDENT', { chamber: 'SOCIAL' }),
          post('FIRST_PRESIDENT'),
        ],
        type: 'CCASS',
      }),
    ).toBe('Premier président, Président de la chambre sociale et Conseiller (profilé)');
  });

  it.each([
    [['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'], "Cours d'appel et tribunaux judiciaires"],
    [['COUR_D_APPEL'], "Cours d'appel"],
    [['TRIBUNAL_JUDICIAIRE'], 'Tribunaux judiciaires'],
  ] as const)(
    'names the types of juridictions %j of a general call as %j',
    (targetJuridictionTypes, label) => {
      expect(
        targetLabelOf({
          targetJuridictions: [],
          targetJuridictionTypes,
          targetPositions: [],
          type: 'GENERAL',
        }),
      ).toBe(label);
    },
  );

  it('lists the juridictions of a specific call', () => {
    expect(
      targetLabelOf({
        targetJuridictions: [{ label: "Cour d'appel d'Agen" }, { label: "Tribunal judiciaire d'Auch" }],
        targetJuridictionTypes: [],
        targetPositions: [],
        type: 'SPECIFIC',
      }),
    ).toBe("Cour d'appel d'Agen et Tribunal judiciaire d'Auch");
  });

  it('names the first three juridictions and counts the others', () => {
    expect(
      targetLabelOf({
        targetJuridictions: ['A', 'B', 'C', 'D', 'E'].map((label) => ({ label })),
        targetJuridictionTypes: [],
        targetPositions: [],
        type: 'SPECIFIC',
      }),
    ).toBe('A, B, C et 2 autres');
  });

  it('names a fourth juridiction rather than counting a single other', () => {
    expect(
      targetLabelOf({
        targetJuridictions: ['A', 'B', 'C', 'D'].map((label) => ({ label })),
        targetJuridictionTypes: [],
        targetPositions: [],
        type: 'SPECIFIC',
      }),
    ).toBe('A, B, C et D');
  });
});

describe('targetJuridictionOf', () => {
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
    expect(
      targetJuridictionOf({ codejur: 'juridiction', libelle, typeJur, ville_jur: null }).shortLabel,
    ).toBe(shortLabel);
  });
});

describe('targetJuridictionTypeOf', () => {
  it.each([
    ['CA', 'COUR_D_APPEL'],
    ['TSA', 'COUR_D_APPEL'],
    ['TJ', 'TRIBUNAL_JUDICIAIRE'],
    ['TPI', 'TRIBUNAL_JUDICIAIRE'],
  ])('groups a juridiction of type %s under %s', (typeJur, type) => {
    expect(targetJuridictionTypeOf(typeJur)).toBe(type);
  });
});

describe('positionPrecisionLabelOf', () => {
  it.each([
    ['COUNSELLOR', 'Précision du poste profilé de conseiller'],
    ['AUDITOR_FIRST_GRADE', "Précision du poste profilé d'auditeur 1er grade"],
  ] as const)('names the precision of a profiled %s', (position, label) => {
    const line = post(position, { profiled: true });

    expect(positionPrecisionLabelOf(line, [line, post('REFERENDARY_COUNSELLOR', { profiled: true })])).toBe(
      label,
    );
  });

  it('numbers the profiled posts of a position in their order', () => {
    const lines = [
      post('COUNSELLOR'),
      post('COUNSELLOR', { id: 'sri', profiled: true }),
      post('COUNSELLOR', { id: 'scd', profiled: true }),
    ];

    expect(lines.slice(1).map((line) => positionPrecisionLabelOf(line, lines))).toEqual([
      'Précision du poste profilé de conseiller n° 1',
      'Précision du poste profilé de conseiller n° 2',
    ]);
  });
});

describe('sortedJuridictions', () => {
  it("puts the cours d'appel first and then sorts each group by city", () => {
    const juridiction = (codejur: string, typeJur: string, ville_jur: string) => ({
      codejur,
      libelle: null,
      typeJur,
      ville_jur,
    });

    expect(
      sortedJuridictions([
        juridiction('TJ  AUCH', 'TJ', 'AUCH'),
        juridiction('TSA SAINT PIERRE ET MIQUELON', 'TSA', 'SAINT PIERRE ET MIQUELON'),
        juridiction('TPI NOUMEA', 'TPI', 'NOUMEA'),
        juridiction('CA  AGEN', 'CA', 'AGEN'),
      ]).map(({ codejur }) => codejur),
    ).toEqual(['CA  AGEN', 'TSA SAINT PIERRE ET MIQUELON', 'TJ  AUCH', 'TPI NOUMEA']);
  });
});

describe('a type of juridiction', () => {
  it.each([
    ['COUR_D_APPEL', "cours d'appel"],
    ['TRIBUNAL_JUDICIAIRE', 'tribunaux judiciaires'],
  ] as const)('names %s within a sentence', (type, inSentence) => {
    expect(targetJuridictionTypeInSentenceOf(type)).toBe(inSentence);
  });
});

describe('the title of the page of a call', () => {
  it.each([
    [
      {
        juridictions: [],
        targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
        targetPositions: [],
        type: 'GENERAL',
      },
      "Premier président de cour d'appel et président de tribunal judiciaire",
    ],
    [
      {
        juridictions: [],
        targetJuridictionTypes: ['TRIBUNAL_JUDICIAIRE'],
        targetPositions: [],
        type: 'GENERAL',
      },
      'Président de tribunal judiciaire',
    ],
    [
      {
        juridictions: [{ typeJur: 'TJ' }],
        targetJuridictionTypes: [],
        targetPositions: [],
        type: 'SPECIFIC',
      },
      'Président de tribunal judiciaire',
    ],
    [
      {
        juridictions: [{ typeJur: 'TJ' }, { typeJur: 'CA' }, { typeJur: 'TJ' }],
        targetJuridictionTypes: [],
        targetPositions: [],
        type: 'SPECIFIC',
      },
      "Premier président de cour d'appel et président de tribunal judiciaire",
    ],
    [
      {
        juridictions: [{ typeJur: 'TSA' }, { typeJur: 'TPI' }],
        targetJuridictionTypes: [],
        targetPositions: [],
        type: 'SPECIFIC',
      },
      "Président de tribunal supérieur d'appel et président de tribunal de première instance",
    ],
    [
      {
        juridictions: [],
        targetJuridictionTypes: [],
        targetPositions: [{ position: 'FIRST_PRESIDENT' }, { position: 'COUNSELLOR' }],
        type: 'CCASS',
      },
      'Premier président et conseiller',
    ],
    [
      {
        juridictions: [],
        targetJuridictionTypes: [],
        targetPositions: [
          { position: 'COUNSELLOR' },
          { position: 'CHAMBER_PRESIDENT' },
          { position: 'CHAMBER_PRESIDENT' },
          { position: 'COUNSELLOR' },
        ],
        type: 'CCASS',
      },
      'Président de chambre et conseiller',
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
