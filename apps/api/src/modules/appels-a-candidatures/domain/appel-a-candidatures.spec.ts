import { DateOnly } from '../../../utils/date-only';
import type { CourDeCassationFonction } from '../../shared/cour-de-cassation-fonction.enum';

import {
  APPEL_WITH_CANDIDATURES_KEPT,
  AppelACandidatures,
  AppelACandidaturesCreated,
  AppelACandidaturesDeleted,
  appelACandidaturesHeadingOf,
  appelACandidaturesLogLabelOf,
  AppelACandidaturesPublished,
  type AppelACandidaturesStatus,
  appelACandidaturesTitleOf,
  AppelACandidaturesUpdated,
  AppelAlreadyPublished,
  AppelHasCandidatures,
  canChangeType,
  canDelete,
  canListCandidatures,
  canPublish,
  ChambreRequired,
  changeNeedsConfirmation,
  DeadlineBeforePublication,
  deletedAppelACandidaturesLogLabelOf,
  deletionRefusalOf,
  DocumentDatesRequired,
  ensureStaysOnline,
  type KnownJuridiction,
  lignesDirectricesDeGestionCheckRequired,
  MissingTargetJuridiction,
  MissingTargetJuridictionType,
  MissingTargetPoste,
  OnlineAppelPostponed,
  postePrecisionLabelOf,
  PosteProfileRepeated,
  PrecisionRepeated,
  PrecisionRequired,
  PUBLICATION_DEADLINE_PASSED,
  PublicationDatesChanged,
  publicationRefusalOf,
  PublicationRefused,
  PUBLISHED_APPEL_KEPT,
  PublishedAppelLocked,
  SignedDocumentLocked,
  SignedDocumentRequired,
  sortedJuridictions,
  targetJuridictionOf,
  targetJuridictionTypeInSentenceOf,
  targetJuridictionTypeOf,
  targetLabelOf,
  TargetPosteRepeated,
  TYPE_KEPT,
  typeChangeDiscardsText,
  typeChangeRefusalOf,
  TypeLocked,
  UnprofilableFonction,
  UntargetableJuridiction,
  VALIDATED_DOCUMENT_KEEPS_APPEL,
  ValidatedDocumentLocked,
} from './appel-a-candidatures';
import type { RequestedTargetPoste, TargetPoste } from './target-poste';

const metadata = {
  comment: null,
  deadline: null,
  lignesDirectricesDeGestionAdaptations: [],
  publishedOn: null,
  targetJuridictions: [],
  targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
  targetPostes: [],
  type: 'GENERAL',
} as const;
const TODAY = new DateOnly(2026, 11, 23);

function poste(fonction: CourDeCassationFonction, props: Partial<TargetPoste> = {}): TargetPoste {
  return {
    adaptsLignesDirectricesDeGestion: false,
    chambre: null,
    fonction,
    id: fonction,
    posteProfileId: null,
    precision: null,
    profiled: false,
    ...props,
  };
}
const NOTHING_KNOWN = { knownJuridictions: new Map<string, KnownJuridiction>(), knownPostesProfiles: [] };
/** a removed juridiction stays known but can no longer be targeted */
const KNOWN_JURIDICTIONS = new Map<string, KnownJuridiction>([
  ['CA  AGEN', { targetable: true, type: 'COUR_D_APPEL' }],
  ['TJ  AUCH', { targetable: true, type: 'TRIBUNAL_JUDICIAIRE' }],
  ['TJ  CAHORS', { targetable: true, type: 'TRIBUNAL_JUDICIAIRE' }],
  ['TSA MAMOUDZOU', { targetable: false, type: 'COUR_D_APPEL' }],
]);
const NO_VALUE = { dateAfter: null, dateBefore: null, typeAfter: null, typeBefore: null };
const AGENT = { id: 'agent', isAdmin: false };
const ADMIN = { id: 'admin', isAdmin: true };

function saved(status: 'PUBLISHED' | 'UNPUBLISHED' = 'UNPUBLISHED', hasCandidatures = false) {
  return AppelACandidatures.from({
    ...metadata,
    document: null,
    hasCandidatures,
    id: 'appel',
    status,
  });
}

describe('AppelACandidatures', () => {
  describe('create', () => {
    it('creates the appel with its comment without the surrounding spaces', () => {
      const createdOn = new DateOnly(2026, 11, 23);
      const appel = AppelACandidatures.create({
        ...NOTHING_KNOWN,
        ...metadata,
        authorId: 'author',
        comment: '  Postes de présidents  ',
        createdOn,
      });

      expect(appel.messages).toEqual([
        new AppelACandidaturesCreated('author', createdOn, [], appel.id, {
          ...metadata,
          comment: 'Postes de présidents',
        }),
      ]);
    });

    it('creates the appel without a comment left with spaces only', () => {
      const appel = AppelACandidatures.create({
        ...NOTHING_KNOWN,
        ...metadata,
        authorId: 'author',
        comment: '   ',
        createdOn: new DateOnly(2026, 11, 23),
      });

      expect(appel.messages).toMatchObject([{ metadata: { comment: null } }]);
    });

    it('refuses a deadline before the publication', () => {
      expect(() =>
        AppelACandidatures.create({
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
      const appel = AppelACandidatures.create({
        ...NOTHING_KNOWN,
        ...metadata,
        authorId: 'author',
        createdOn: new DateOnly(2026, 11, 23),
        deadline: new DateOnly(2026, 12, 1),
        publishedOn: new DateOnly(2026, 12, 1),
      });

      expect(appel.messages).toHaveLength(1);
    });
  });

  describe('update', () => {
    it('names only the fields that changed in the order of the form', () => {
      const appel = saved();
      const changed = { ...metadata, comment: 'Postes vacants', deadline: new DateOnly(2027, 1, 15) };

      appel.update({ ...NOTHING_KNOWN, ...changed, actor: AGENT, today: TODAY });

      expect(appel.messages).toEqual([
        new AppelACandidaturesUpdated(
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
          'appel',
          changed,
          { added: [], removed: [] },
          [],
          [],
          false,
        ),
      ]);
    });

    it('tells a field emptied from a field given another value', () => {
      const appel = AppelACandidatures.from({
        document: null,
        ...metadata,
        comment: 'Postes vacants',
        deadline: new DateOnly(2027, 1, 15),
        hasCandidatures: false,
        id: 'appel',
        status: 'UNPUBLISHED',
      });

      appel.update({ ...NOTHING_KNOWN, ...metadata, actor: AGENT, comment: 'Postes créés', today: TODAY });

      expect(appel.messages).toMatchObject([
        {
          fields: [
            { change: 'REMOVED', field: 'DEADLINE' },
            { change: 'CHANGED', field: 'COMMENT' },
          ],
        },
      ]);
    });

    it('leaves no trace when nothing changed', () => {
      const appel = saved();

      appel.update({ ...NOTHING_KNOWN, ...metadata, actor: AGENT, today: TODAY });

      expect(appel.messages).toEqual([]);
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

    it('refuses an agent once the appel is published', () => {
      expect(() =>
        saved('PUBLISHED').update({
          ...NOTHING_KNOWN,
          ...metadata,
          actor: AGENT,
          comment: 'Corrigé',
          today: TODAY,
        }),
      ).toThrow(PublishedAppelLocked);
    });

    it('refuses an administrator to postpone an appel the candidates already see', () => {
      const online = AppelACandidatures.from({
        ...metadata,
        document: null,
        hasCandidatures: false,
        id: 'appel',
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
      ).toThrow(OnlineAppelPostponed);
    });

    it('asks for the publication date its document prints rather than refusing to take an online appel off', () => {
      const online = AppelACandidatures.from({
        ...metadata,
        deadline: new DateOnly(2027, 1, 15),
        document: { isEdited: false, isGenerated: true, status: 'PUBLISHED' },
        hasCandidatures: false,
        id: 'appel',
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
      const online = AppelACandidatures.from({
        ...metadata,
        deadline: new DateOnly(2027, 1, 15),
        document: { isEdited: false, isGenerated: false, status: 'PUBLISHED' },
        hasCandidatures: false,
        id: 'appel',
        publishedOn: TODAY,
        status: 'PUBLISHED',
      });

      expect(() =>
        online.update({ ...NOTHING_KNOWN, ...metadata, actor: ADMIN, publishedOn: TODAY, today: TODAY }),
      ).toThrow(DocumentDatesRequired);
    });

    it('refuses to change what the version signed without a generated document prints until it is removed', () => {
      const appel = AppelACandidatures.from({
        ...metadata,
        deadline: new DateOnly(2027, 1, 15),
        document: { isEdited: false, isGenerated: false, status: 'SIGNED' },
        hasCandidatures: false,
        id: 'appel',
        publishedOn: new DateOnly(2026, 12, 7),
        status: 'UNPUBLISHED',
      });

      expect(() =>
        appel.update({
          ...NOTHING_KNOWN,
          ...metadata,
          actor: AGENT,
          deadline: new DateOnly(2027, 1, 20),
          publishedOn: new DateOnly(2026, 12, 7),
          today: TODAY,
        }),
      ).toThrow(SignedDocumentLocked);
    });

    it('lets an administrator change a published appel', () => {
      const appel = saved('PUBLISHED');

      appel.update({ ...NOTHING_KNOWN, ...metadata, actor: ADMIN, comment: 'Corrigé', today: TODAY });

      expect(appel.messages).toMatchObject([{ fields: [{ change: 'ADDED', field: 'COMMENT' }] }]);
    });

    describe('its type', () => {
      const toCourOfCassation = { targetPostes: [poste('CONSEILLER')], type: 'CCASS' } as const;

      it.each([
        ['a published appel', 'PUBLISHED', false],
        ['an unpublished appel that received a candidature', 'UNPUBLISHED', true],
      ] as const)('stays even for an administrator on %s', (_state, status, hasCandidatures) => {
        expect(() =>
          saved(status, hasCandidatures).update({
            ...NOTHING_KNOWN,
            ...metadata,
            ...toCourOfCassation,
            actor: ADMIN,
            today: TODAY,
          }),
        ).toThrow(TypeLocked);
      });

      it('changes while the appel is neither published nor received a candidature', () => {
        const appel = saved();

        appel.update({ ...NOTHING_KNOWN, ...metadata, ...toCourOfCassation, actor: AGENT, today: TODAY });

        expect(appel.messages).toMatchObject([
          {
            fields: [
              { field: 'TYPE', typeAfter: 'CCASS', typeBefore: 'GENERAL' },
              { field: 'TARGET_POSTES' },
            ],
          },
        ]);
      });

      it('lets an administrator change another field of a published appel that received a candidature sending its type back', () => {
        const appel = saved('PUBLISHED', true);

        appel.update({ ...NOTHING_KNOWN, ...metadata, actor: ADMIN, comment: 'Corrigé', today: TODAY });

        expect(appel.messages).toMatchObject([{ fields: [{ change: 'ADDED', field: 'COMMENT' }] }]);
      });

      it('tells an agent the appel is published rather than that its type stays', () => {
        expect(() =>
          saved('PUBLISHED').update({
            ...NOTHING_KNOWN,
            ...metadata,
            ...toCourOfCassation,
            actor: AGENT,
            today: TODAY,
          }),
        ).toThrow(PublishedAppelLocked);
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
        const appel = AppelACandidatures.from({
          ...metadata,
          ...dates,
          document: { isEdited: false, isGenerated: true, status: 'VALIDATED' },
          hasCandidatures: false,
          id: 'appel',
          status,
        });

        appel.update({ ...NOTHING_KNOWN, ...metadata, ...dates, ...changed, actor, today: TODAY });

        expect(appel.messages).toMatchObject([{ documentBackToDraft }]);
      },
    );

    describe('once the president signed the document', () => {
      const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
      const signed = (status: AppelACandidaturesStatus) =>
        AppelACandidatures.from({
          ...metadata,
          ...dates,
          document: { isEdited: false, isGenerated: true, status: 'SIGNED' },
          hasCandidatures: false,
          id: 'appel',
          status,
        });

      it('refuses to change what the document prints since the signed version would no longer be its text', () => {
        const appel = signed('UNPUBLISHED');

        expect(() =>
          appel.update({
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
        const appel = signed('UNPUBLISHED');

        appel.update({
          ...NOTHING_KNOWN,
          ...metadata,
          ...dates,
          actor: AGENT,
          comment: 'Postes vacants',
          today: TODAY,
        });

        expect(appel.messages).toMatchObject([{ documentBackToDraft: false, signedVersionOutdated: false }]);
      });
    });

    describe('once the appel is published with its signed document', () => {
      const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
      const published = () =>
        AppelACandidatures.from({
          ...metadata,
          ...dates,
          document: { isEdited: false, isGenerated: true, status: 'PUBLISHED' },
          hasCandidatures: false,
          id: 'appel',
          status: 'PUBLISHED',
        });

      it.each([
        { changed: { deadline: new DateOnly(2027, 1, 20) }, signedAgain: true },
        { changed: { comment: 'Postes vacants' }, signedAgain: false },
      ] as const)(
        'has the document signed again once what it prints changes: $changed',
        ({ changed, signedAgain }) => {
          const appel = published();

          appel.update({ ...NOTHING_KNOWN, ...metadata, ...dates, ...changed, actor: ADMIN, today: TODAY });

          expect(appel.messages).toMatchObject([
            { documentBackToDraft: signedAgain, signedVersionOutdated: signedAgain },
          ]);
        },
      );

      it('outdates the signed version of an appel signed without a generated document but has no document to bring back to draft', () => {
        const appel = AppelACandidatures.from({
          ...metadata,
          ...dates,
          document: { isEdited: false, isGenerated: false, status: 'PUBLISHED' },
          hasCandidatures: false,
          id: 'appel',
          status: 'PUBLISHED',
        });

        appel.update({
          ...NOTHING_KNOWN,
          ...metadata,
          ...dates,
          actor: ADMIN,
          deadline: new DateOnly(2027, 1, 20),
          today: TODAY,
        });

        expect(appel.messages).toMatchObject([{ documentBackToDraft: false, signedVersionOutdated: true }]);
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
        const appel = AppelACandidatures.from({
          ...metadata,
          ...dates,
          document: { isEdited: true, isGenerated: true, status: 'DRAFT' },
          hasCandidatures: false,
          id: 'appel',
          status: 'UNPUBLISHED',
        });

        appel.update({ ...NOTHING_KNOWN, ...metadata, ...dates, ...changed, actor: AGENT, today: TODAY });

        expect(appel.messages).toMatchObject([{ editedText }]);
      },
    );

    it('discards a text edited by hand for the template of another type and says so in the history', () => {
      const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
      const appel = AppelACandidatures.from({
        ...metadata,
        ...dates,
        document: { isEdited: true, isGenerated: true, status: 'DRAFT' },
        hasCandidatures: false,
        id: 'appel',
        status: 'UNPUBLISHED',
      });

      appel.update({
        ...NOTHING_KNOWN,
        ...metadata,
        ...dates,
        actor: AGENT,
        targetPostes: [poste('CONSEILLER')],
        today: TODAY,
        type: 'CCASS',
      });

      expect(appel.messages).toMatchObject([
        {
          editedText: 'DISCARDED',
          fields: [
            { field: 'TYPE' },
            { field: 'TARGET_POSTES' },
            { change: 'CHANGED', field: 'DOCUMENT_TEXT' },
          ],
        },
      ]);
    });

    it('keeps both dates of an appel whose document prints them', () => {
      const appel = AppelACandidatures.from({
        ...metadata,
        deadline: new DateOnly(2027, 1, 15),
        document: { isEdited: false, isGenerated: true, status: 'DRAFT' },
        hasCandidatures: false,
        id: 'appel',
        publishedOn: new DateOnly(2026, 12, 7),
        status: 'UNPUBLISHED',
      });

      expect(() =>
        appel.update({
          ...NOTHING_KNOWN,
          ...metadata,
          actor: AGENT,
          publishedOn: new DateOnly(2026, 12, 7),
          today: TODAY,
        }),
      ).toThrow(DocumentDatesRequired);
    });
  });

  describe('lignesDirectricesDeGestionCheckRequired', () => {
    it.each([
      { adaptations: [], adapts: false, reminds: false, type: 'GENERAL' },
      { adaptations: [], adapts: false, reminds: true, type: 'SPECIFIC' },
      { adaptations: ['TJ  AUCH'], adapts: false, reminds: false, type: 'SPECIFIC' },
      { adaptations: [], adapts: false, reminds: true, type: 'CCASS' },
      { adaptations: [], adapts: true, reminds: false, type: 'CCASS' },
    ] as const)(
      'reminds a $type appel adapting $adaptations and a poste adapting: $adapts => $reminds',
      ({ adaptations, adapts, reminds, type }) => {
        expect(
          lignesDirectricesDeGestionCheckRequired({
            lignesDirectricesDeGestionAdaptations: adaptations,
            targetPostes: [poste('CONSEILLER', { adaptsLignesDirectricesDeGestion: adapts })],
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
        refusal: VALIDATED_DOCUMENT_KEEPS_APPEL,
        status: 'UNPUBLISHED',
      },
      { actor: AGENT, documentStatus: 'DRAFT', refusal: null, status: 'UNPUBLISHED' },
      { actor: AGENT, documentStatus: null, refusal: PUBLISHED_APPEL_KEPT, status: 'PUBLISHED' },
      { actor: ADMIN, documentStatus: 'PUBLISHED', refusal: null, status: 'PUBLISHED' },
      {
        actor: AGENT,
        documentStatus: 'SIGNED',
        refusal: VALIDATED_DOCUMENT_KEEPS_APPEL,
        status: 'UNPUBLISHED',
      },
    ] as const)(
      'explains a refused deletion: $documentStatus $status',
      ({ actor, documentStatus, refusal, status }) => {
        expect(deletionRefusalOf({ documentStatus, hasCandidatures: false, status }, actor)).toBe(refusal);
      },
    );
  });

  describe('publish', () => {
    const PUBLISHED_ON = DateOnly.fromString('2027-01-04', 'yyyy-MM-dd');
    const DEADLINE = DateOnly.fromString('2027-02-01', 'yyyy-MM-dd');
    const dated = (
      status: AppelACandidaturesStatus,
      documentStatus: 'DRAFT' | 'VALIDATED' | 'SIGNED' | 'PUBLISHED' | null,
    ) =>
      AppelACandidatures.from({
        ...metadata,
        deadline: DEADLINE,
        document: documentStatus && { isEdited: false, isGenerated: true, status: documentStatus },
        hasCandidatures: false,
        id: 'appel',
        publishedOn: PUBLISHED_ON,
        status,
      });
    const confirmed = { actor: AGENT, deadline: DEADLINE, publishedOn: PUBLISHED_ON, today: TODAY };

    it('publishes an appel whose document the president signed', () => {
      const appel = dated('UNPUBLISHED', 'SIGNED');

      appel.publish(confirmed);

      expect(appel.messages).toEqual([new AppelACandidaturesPublished('agent', 'appel')]);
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
    ] as const)('tells whether a signed appel can be published %s', (_day, today, allowed) => {
      expect(
        canPublish(
          { deadline: DEADLINE, documentStatus: 'SIGNED', publishedOn: PUBLISHED_ON, status: 'UNPUBLISHED' },
          today,
        ),
      ).toBe(allowed);
    });

    it.each([
      ['a signed appel on its deadline', 'SIGNED', DEADLINE, null],
      [
        'a signed appel the day after its deadline',
        'SIGNED',
        DateOnly.fromString('2027-02-02', 'yyyy-MM-dd'),
        PUBLICATION_DEADLINE_PASSED,
      ],
      [
        'a validated appel the day after its deadline',
        'VALIDATED',
        DateOnly.fromString('2027-02-02', 'yyyy-MM-dd'),
        null,
      ],
    ] as const)('explains why %s cannot be published', (_appel, documentStatus, today, refusal) => {
      expect(
        publicationRefusalOf(
          { deadline: DEADLINE, documentStatus, publishedOn: PUBLISHED_ON, status: 'UNPUBLISHED' },
          today,
        ),
      ).toBe(refusal);
    });

    it('refuses a signed appel past its deadline since it could no longer receive candidatures', () => {
      const today = DateOnly.fromString('2027-02-02', 'yyyy-MM-dd');

      expect(() => dated('UNPUBLISHED', 'SIGNED').publish({ ...confirmed, today })).toThrow(
        new PublicationRefused(PUBLICATION_DEADLINE_PASSED),
      );
    });

    it('refuses an appel already published', () => {
      expect(() => dated('PUBLISHED', 'PUBLISHED').publish(confirmed)).toThrow(AppelAlreadyPublished);
    });

    it.each([null, 'DRAFT', 'VALIDATED'] as const)(
      'refuses an appel whose document is %s since the website publishes the signed version',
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
      { allowed: false, hasCandidatures: false, refusal: TYPE_KEPT, status: 'PUBLISHED' },
      { allowed: false, hasCandidatures: true, refusal: TYPE_KEPT, status: 'UNPUBLISHED' },
      { allowed: true, hasCandidatures: false, refusal: null, status: 'UNPUBLISHED' },
    ] as const)(
      'tells whether the type may still change and why not: $status, candidatures $hasCandidatures',
      ({ allowed, hasCandidatures, refusal, status }) => {
        const appel = { hasCandidatures, status };

        expect({ allowed: canChangeType(appel), refusal: typeChangeRefusalOf(appel) }).toEqual({
          allowed,
          refusal,
        });
      },
    );
  });

  describe('delete', () => {
    it('refuses an agent once the SG validated the document of the appel', () => {
      const appel = AppelACandidatures.from({
        ...metadata,
        document: { isEdited: false, isGenerated: true, status: 'VALIDATED' },
        hasCandidatures: false,
        id: 'appel',
        status: 'UNPUBLISHED',
      });

      expect(() => appel.delete(AGENT)).toThrow(ValidatedDocumentLocked);
    });

    it('deletes an unpublished appel', () => {
      const appel = saved();

      appel.delete(AGENT);

      expect(appel.messages).toEqual([new AppelACandidaturesDeleted('agent', 'appel')]);
    });

    it('refuses an agent once the appel is published', () => {
      expect(() => saved('PUBLISHED').delete(AGENT)).toThrow(PublishedAppelLocked);
    });

    it('lets an administrator delete a published appel', () => {
      const appel = saved('PUBLISHED');

      appel.delete(ADMIN);

      expect(appel.messages).toEqual([new AppelACandidaturesDeleted('admin', 'appel')]);
    });

    it('refuses even an administrator once the appel received a candidature', () => {
      const appel = AppelACandidatures.from({
        ...metadata,
        document: null,
        hasCandidatures: true,
        id: 'appel',
        status: 'PUBLISHED',
      });

      expect(() => appel.delete(ADMIN)).toThrow(AppelHasCandidatures);
    });
  });

  describe('an appel for the Cour de cassation', () => {
    const ccass = {
      ...metadata,
      authorId: 'author',
      createdOn: new DateOnly(2026, 11, 25),
      targetJuridictionTypes: [],
      type: 'CCASS',
    } as const;
    const savedWith = (targetPostes: readonly TargetPoste[]) =>
      AppelACandidatures.from({
        document: null,
        ...ccass,
        hasCandidatures: false,
        id: 'appel',
        status: 'UNPUBLISHED',
        targetPostes,
      });
    const updating = (targetPostes: readonly RequestedTargetPoste[]) => ({
      ...NOTHING_KNOWN,
      ...ccass,
      actor: AGENT,
      targetPostes,
      today: TODAY,
    });

    it('refuses an appel that targets no poste', () => {
      expect(() => AppelACandidatures.create({ ...NOTHING_KNOWN, ...ccass, targetPostes: [] })).toThrow(
        MissingTargetPoste,
      );
    });

    it('sorts the postes by the hierarchy then the chambres with the poste not profiled before the profiled ones', () => {
      const appel = AppelACandidatures.create({
        ...NOTHING_KNOWN,
        ...ccass,
        targetPostes: [
          poste('CONSEILLER', { profiled: true }),
          poste('PRESIDENT_DE_CHAMBRE', { chambre: 'SOCIALE' }),
          poste('CONSEILLER'),
          poste('PRESIDENT_DE_CHAMBRE', { chambre: 'PREMIERE_CIVILE' }),
          poste('PREMIER_PRESIDENT'),
        ],
      });

      expect(appel.messages).toMatchObject([
        {
          metadata: {
            targetPostes: [
              { fonction: 'PREMIER_PRESIDENT' },
              { chambre: 'PREMIERE_CIVILE', fonction: 'PRESIDENT_DE_CHAMBRE' },
              { chambre: 'SOCIALE', fonction: 'PRESIDENT_DE_CHAMBRE' },
              { fonction: 'CONSEILLER', profiled: false },
              { fonction: 'CONSEILLER', profiled: true },
            ],
          },
        },
      ]);
    });

    it.each([
      ['the premier président', [poste('PREMIER_PRESIDENT'), poste('PREMIER_PRESIDENT', { id: 'other' })]],
      [
        'the president of a chambre',
        [
          poste('PRESIDENT_DE_CHAMBRE', { chambre: 'SOCIALE' }),
          poste('PRESIDENT_DE_CHAMBRE', { chambre: 'SOCIALE', id: 'other' }),
        ],
      ],
      ['a poste not profiled', [poste('CONSEILLER'), poste('CONSEILLER', { id: 'other' })]],
    ])('refuses %s twice', (_, targetPostes) => {
      expect(() => AppelACandidatures.create({ ...NOTHING_KNOWN, ...ccass, targetPostes })).toThrow(
        TargetPosteRepeated,
      );
    });

    it('refuses two profiled postes of a fonction with the same precision whatever its case and its spaces', () => {
      expect(() =>
        AppelACandidatures.create({
          ...NOTHING_KNOWN,
          ...ccass,
          targetPostes: [
            poste('AUDITEUR_PREMIER_GRADE', { precision: 'Affecté au SDER', profiled: true }),
            poste('AUDITEUR_PREMIER_GRADE', { id: 'other', precision: ' affecté au SDER ', profiled: true }),
          ],
        }),
      ).toThrow(PrecisionRepeated);
    });

    it.each([
      [
        'two profiled postes of a fonction still without a precision',
        [poste('CONSEILLER', { profiled: true }), poste('CONSEILLER', { id: 'other', profiled: true })],
      ],
      [
        'a precision shared by two fonctions',
        [
          poste('AUDITEUR_PREMIER_GRADE', { precision: 'affecté au SDER', profiled: true }),
          poste('AUDITEUR_SECOND_GRADE', { precision: 'affecté au SDER', profiled: true }),
        ],
      ],
    ])('accepts %s', (_, targetPostes) => {
      expect(() => AppelACandidatures.create({ ...NOTHING_KNOWN, ...ccass, targetPostes })).not.toThrow();
    });

    it('refuses a profiled poste named by two lines', () => {
      expect(() =>
        AppelACandidatures.create({
          ...NOTHING_KNOWN,
          ...ccass,
          targetPostes: [
            poste('CONSEILLER', { posteProfileId: 'sri', precision: 'SRI', profiled: true }),
            poste('CONSEILLER', { id: 'other', posteProfileId: 'sri', precision: 'SCD', profiled: true }),
          ],
        }),
      ).toThrow(PosteProfileRepeated);
    });

    it('forgets the profiled poste of a line no longer profiled', () => {
      const appel = AppelACandidatures.create({
        ...NOTHING_KNOWN,
        ...ccass,
        targetPostes: [poste('CONSEILLER', { posteProfileId: 'sri' })],
      });

      expect(appel.messages).toMatchObject([
        { metadata: { targetPostes: [{ posteProfileId: null, profiled: false }] } },
      ]);
    });

    it('targets several profiled postes of a fonction beside its poste not profiled', () => {
      const appel = AppelACandidatures.create({
        ...NOTHING_KNOWN,
        ...ccass,
        targetPostes: [
          poste('CONSEILLER'),
          poste('CONSEILLER', { id: 'sri', precision: 'SRI', profiled: true }),
          poste('CONSEILLER', { id: 'scd', precision: 'SCD', profiled: true }),
        ],
      });

      expect(appel.messages).toMatchObject([
        {
          metadata: {
            targetPostes: [
              { profiled: false },
              { precision: 'SRI', profiled: true },
              { precision: 'SCD', profiled: true },
            ],
          },
        },
      ]);
    });

    it('refuses a président de chambre without a chambre', () => {
      expect(() =>
        AppelACandidatures.create({
          ...NOTHING_KNOWN,
          ...ccass,
          targetPostes: [poste('PRESIDENT_DE_CHAMBRE')],
        }),
      ).toThrow(ChambreRequired);
    });

    it('drops the chambre of another fonction and the precision of a poste not profiled', () => {
      const appel = AppelACandidatures.create({
        ...NOTHING_KNOWN,
        ...ccass,
        targetPostes: [poste('CONSEILLER', { chambre: 'SOCIALE', precision: 'SRI' })],
      });

      expect(appel.messages).toMatchObject([
        { metadata: { targetPostes: [{ chambre: null, precision: null }] } },
      ]);
    });

    it('notes nothing when the postes read come back in another order', () => {
      const appel = savedWith([poste('CONSEILLER'), poste('PREMIER_PRESIDENT')]);

      appel.update(updating([poste('PREMIER_PRESIDENT'), poste('CONSEILLER')]));

      expect(appel.messages).toEqual([]);
    });

    it('names the period before the postes as the form does', () => {
      const appel = savedWith([poste('CONSEILLER')]);

      appel.update({
        ...updating([poste('CONSEILLER'), poste('PREMIER_PRESIDENT')]),
        publishedOn: new DateOnly(2026, 12, 1),
      });

      expect(appel.messages).toMatchObject([
        { fields: [{ field: 'PUBLISHED_ON' }, { field: 'TARGET_POSTES' }] },
      ]);
    });

    it('names the postes an update changed', () => {
      const appel = savedWith([poste('CONSEILLER')]);

      appel.update(updating([poste('CONSEILLER'), poste('PRESIDENT_DE_CHAMBRE', { chambre: 'SOCIALE' })]));

      expect(appel.messages).toMatchObject([{ fields: [{ change: 'ADDED', field: 'TARGET_POSTES' }] }]);
    });

    describe('the id of a poste its candidatures name', () => {
      it('stays while the poste changes only its precision or its adaptation', () => {
        const appel = savedWith([poste('CONSEILLER', { precision: 'SRI', profiled: true })]);

        appel.update(
          updating([
            poste('CONSEILLER', { adaptsLignesDirectricesDeGestion: true, precision: 'SCD', profiled: true }),
          ]),
        );

        expect(appel.messages).toMatchObject([
          { metadata: { targetPostes: [{ id: 'CONSEILLER' }] }, postes: { added: [], removed: [] } },
        ]);
      });

      it.each([
        ['another chambre', poste('PRESIDENT_DE_CHAMBRE', { chambre: 'SOCIALE' }), { chambre: 'CRIMINELLE' }],
        ['profiled', poste('CONSEILLER'), { profiled: true }],
        ['no longer profiled', poste('CONSEILLER', { profiled: true }), { profiled: false }],
      ] as const)('changes once the poste becomes %s: it is another poste', (_, before, change) => {
        const appel = savedWith([before]);

        appel.update(updating([{ ...before, ...change }]));

        const [updated] = appel.messages as [AppelACandidaturesUpdated];
        expect(updated.metadata.targetPostes[0]!.id).not.toBe(before.id);
        expect(updated.postes).toMatchObject({ added: [change], removed: [{ id: before.id }] });
      });

      it('comes back to a poste not profiled the form removed then added again without it', () => {
        const appel = savedWith([poste('PRESIDENT_DE_CHAMBRE', { chambre: 'SOCIALE' })]);

        appel.update(
          updating([
            {
              ...poste('PRESIDENT_DE_CHAMBRE', {
                adaptsLignesDirectricesDeGestion: true,
                chambre: 'SOCIALE',
              }),
              id: null,
            },
          ]),
        );

        expect(appel.messages).toMatchObject([
          {
            metadata: { targetPostes: [{ id: 'PRESIDENT_DE_CHAMBRE' }] },
            postes: { added: [], removed: [] },
          },
        ]);
      });

      it('changes for a profiled poste the form removed then added again without it', () => {
        const before = poste('CONSEILLER', { precision: 'SRI', profiled: true });
        const appel = savedWith([before]);

        appel.update(updating([{ ...before, id: null, precision: 'SCD' }]));

        const [updated] = appel.messages as [AppelACandidaturesUpdated];
        expect(updated.metadata.targetPostes[0]!.id).not.toBe(before.id);
        expect(updated.postes).toMatchObject({
          added: [{ precision: 'SCD' }],
          removed: [{ id: before.id }],
        });
      });

      it('is given once when the form sends it twice', () => {
        const appel = savedWith([poste('CONSEILLER', { profiled: true })]);

        appel.update(
          updating([
            poste('CONSEILLER', { precision: 'SRI', profiled: true }),
            poste('CONSEILLER', { precision: 'SCD', profiled: true }),
          ]),
        );

        const [updated] = appel.messages as [AppelACandidaturesUpdated];
        expect(new Set(updated.metadata.targetPostes.map(({ id }) => id)).size).toBe(2);
      });
    });

    it('carries the postes added to the adaptation and removed from it for the journal', () => {
      const appel = savedWith([
        poste('CONSEILLER', { adaptsLignesDirectricesDeGestion: true }),
        poste('AUDITEUR_PREMIER_GRADE'),
      ]);

      appel.update(
        updating([
          poste('CONSEILLER'),
          poste('AUDITEUR_PREMIER_GRADE', { adaptsLignesDirectricesDeGestion: true }),
        ]),
      );

      expect(appel.messages).toMatchObject([
        {
          adaptedPostes: {
            added: [{ fonction: 'AUDITEUR_PREMIER_GRADE' }],
            removed: [{ fonction: 'CONSEILLER' }],
          },
          fields: [{ change: 'CHANGED', field: 'LIGNES_DIRECTRICES_DE_GESTION_ADAPTATION' }],
        },
      ]);
    });

    describe('a profiled poste', () => {
      const SRI = 'chargé de mission à la première présidence, chef du service des relations internationales';

      it('keeps its precision without the surrounding spaces', () => {
        const appel = AppelACandidatures.create({
          ...NOTHING_KNOWN,
          ...ccass,
          targetPostes: [
            poste('CONSEILLER_REFERENDAIRE', { precision: '  ', profiled: true }),
            poste('AUDITEUR_PREMIER_GRADE', { precision: ` ${SRI} `, profiled: true }),
          ],
        });

        expect(appel.messages).toMatchObject([
          {
            metadata: {
              targetPostes: [
                { fonction: 'CONSEILLER_REFERENDAIRE', precision: null },
                { fonction: 'AUDITEUR_PREMIER_GRADE', precision: SRI },
              ],
            },
          },
        ]);
      });

      describe('with a document that prints the precisions', () => {
        const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
        const SAVED = [
          poste('CONSEILLER', { precision: SRI, profiled: true }),
          poste('CONSEILLER_REFERENDAIRE'),
        ];
        const printed = (isEdited = false, targetPostes = SAVED) =>
          AppelACandidatures.from({
            ...ccass,
            ...dates,
            document: { isEdited, isGenerated: true, status: 'DRAFT' },
            hasCandidatures: false,
            id: 'appel',
            status: 'UNPUBLISHED',
            targetPostes,
          });
        const profiling = (conseiller: string | null, referendaire: string | null) => ({
          ...updating([
            poste('CONSEILLER', { precision: conseiller, profiled: true }),
            poste('CONSEILLER_REFERENDAIRE', { precision: referendaire, profiled: true }),
          ]),
          ...dates,
        });

        it.each([
          ['a poste newly profiled without its precision', SRI, null],
          ['an emptied precision', ' ', SRI],
        ])('refuses %s', (_, conseiller, referendaire) => {
          expect(() => printed().update(profiling(conseiller, referendaire))).toThrow(PrecisionRequired);
        });

        it('profiles a new poste with its precision', () => {
          expect(() => printed().update(profiling(SRI, SRI))).not.toThrow();
        });

        it.each([
          ['a poste', [...SAVED, poste('AUDITEUR_PREMIER_GRADE')]],
          ['a profiled poste', [poste('CONSEILLER'), SAVED[1]!]],
          ['a precision', [{ ...SAVED[0]!, precision: 'Autre précision' }, SAVED[1]!]],
          ['an adapted poste', [{ ...SAVED[0]!, adaptsLignesDirectricesDeGestion: true }, SAVED[1]!]],
        ] as const)('outdates a text edited by hand once %s changes', (_, targetPostes) => {
          const appel = printed(true);

          appel.update({ ...updating(targetPostes), ...dates });

          expect(appel.messages).toMatchObject([{ editedText: 'OUTDATED' }]);
        });

        it('notes a line that picks another profiled poste with the same precision but keeps the document', () => {
          const appel = printed(true);

          appel.update({ ...updating([{ ...SAVED[0]!, posteProfileId: 'sri' }, SAVED[1]!]), ...dates });

          expect(appel.messages).toMatchObject([
            {
              documentBackToDraft: false,
              editedText: 'KEPT',
              fields: [{ change: 'CHANGED', field: 'POSTE_PROFILE' }],
              postesProfiles: [{ id: SAVED[0]!.id, posteProfileId: 'sri' }],
            },
          ]);
        });

        it('changes nothing for a line that leaves its profiled poste for a new one its precision names again', () => {
          const linked = [{ ...SAVED[0]!, posteProfileId: 'sri' }, SAVED[1]!];
          const appel = printed(false, linked);

          appel.update({
            ...updating([{ ...linked[0]!, posteProfileId: null }, SAVED[1]!]),
            ...dates,
            knownPostesProfiles: [{ fonction: 'CONSEILLER', id: 'sri', precision: SRI }],
          });

          expect(appel.messages).toEqual([]);
        });

        it('notes a line that leaves its profiled poste for a new one no known poste precision names', () => {
          const linked = [{ ...SAVED[0]!, posteProfileId: 'sri' }, SAVED[1]!];
          const appel = printed(false, linked);

          appel.update({ ...updating([{ ...linked[0]!, posteProfileId: null }, SAVED[1]!]), ...dates });

          expect(appel.messages).toMatchObject([
            {
              fields: [{ change: 'CHANGED', field: 'POSTE_PROFILE' }],
              postesProfiles: [{ posteProfileId: null }],
            },
          ]);
        });
      });

      it('refuses to profile a fonction other than an auditeur or a conseiller', () => {
        expect(() =>
          AppelACandidatures.create({
            ...NOTHING_KNOWN,
            ...ccass,
            targetPostes: [poste('PRESIDENT_DE_CHAMBRE', { chambre: 'SOCIALE', profiled: true })],
          }),
        ).toThrow(UnprofilableFonction);
      });

      it('notes a poste profiled or no longer as another poste with the precision typed while profiling', () => {
        const appel = savedWith([poste('CONSEILLER', { profiled: true }), poste('CONSEILLER_REFERENDAIRE')]);

        appel.update(
          updating([
            poste('CONSEILLER'),
            poste('CONSEILLER_REFERENDAIRE', { precision: SRI, profiled: true }),
          ]),
        );

        expect(appel.messages).toMatchObject([
          {
            fields: [
              { change: 'CHANGED', field: 'TARGET_POSTES' },
              { change: 'CHANGED', field: 'POSTE_PRECISION' },
            ],
            postes: {
              added: [
                { fonction: 'CONSEILLER', profiled: false },
                { fonction: 'CONSEILLER_REFERENDAIRE', profiled: true },
              ],
              removed: [
                { fonction: 'CONSEILLER', profiled: true },
                { fonction: 'CONSEILLER_REFERENDAIRE', profiled: false },
              ],
            },
            precisions: [{ change: 'ADDED', line: { fonction: 'CONSEILLER_REFERENDAIRE' } }],
          },
        ]);
      });

      it.each([
        {
          after: [SRI, null],
          before: [null, null],
          precisions: [{ change: 'ADDED', line: { fonction: 'CONSEILLER' } }],
        },
        {
          after: [null, null],
          before: [SRI, null],
          precisions: [{ change: 'REMOVED', line: { fonction: 'CONSEILLER' } }],
        },
        {
          after: ['affecté au service de documentation', null],
          before: [SRI, null],
          precisions: [{ change: 'CHANGED', line: { fonction: 'CONSEILLER' } }],
        },
        {
          after: [SRI, null],
          before: [null, SRI],
          precisions: [
            { change: 'ADDED', line: { fonction: 'CONSEILLER' } },
            { change: 'REMOVED', line: { fonction: 'CONSEILLER_REFERENDAIRE' } },
          ],
        },
      ] as const)(
        'notes the precision of each poste from $before to $after',
        ({ after, before, precisions }) => {
          const profiledOf = ([conseiller, referendaire]: readonly [string | null, string | null]) => [
            poste('CONSEILLER', { precision: conseiller, profiled: true }),
            poste('CONSEILLER_REFERENDAIRE', { precision: referendaire, profiled: true }),
          ];
          const appel = savedWith(profiledOf(before));

          appel.update(updating(profiledOf(after)));

          expect(appel.messages).toMatchObject([
            { fields: [{ change: 'CHANGED', field: 'POSTE_PRECISION' }], precisions },
          ]);
        },
      );

      it('notes only the precision changed among two profiled postes of a fonction', () => {
        const conseillers = (first: string) => [
          poste('CONSEILLER', { id: 'conseiller-1', precision: first, profiled: true }),
          poste('CONSEILLER', { id: 'conseiller-2', precision: SRI, profiled: true }),
        ];
        const appel = savedWith(conseillers('affecté au service de documentation'));

        appel.update(updating(conseillers('chargé de mission')));

        expect(appel.messages).toMatchObject([
          { precisions: [{ change: 'CHANGED', line: { id: 'conseiller-1' } }] },
        ]);
      });

      it('keeps the profiled poste of a line a page sends without it', () => {
        const { posteProfileId: _, ...sent } = poste('CONSEILLER', { precision: SRI, profiled: true });
        const appel = savedWith([
          poste('CONSEILLER', { posteProfileId: 'sri', precision: SRI, profiled: true }),
        ]);

        appel.update(updating([{ ...sent, adaptsLignesDirectricesDeGestion: true }]));

        expect(appel.messages).toMatchObject([
          { metadata: { targetPostes: [{ posteProfileId: 'sri' }] }, postesProfiles: [] },
        ]);
      });
    });
  });

  describe('a specific appel', () => {
    const specific = {
      ...metadata,
      authorId: 'author',
      createdOn: new DateOnly(2026, 11, 26),
      knownJuridictions: KNOWN_JURIDICTIONS,
      knownPostesProfiles: [],
      targetJuridictionTypes: [],
      type: 'SPECIFIC',
    } as const;

    it('keeps an adaptation of the lignes directrices de gestion only for a juridiction the appel targets', () => {
      const appel = AppelACandidatures.create({
        ...specific,
        lignesDirectricesDeGestionAdaptations: ['TJ  AUCH', 'CA  AGEN', 'TJ  AUCH'],
        targetJuridictions: ['TJ  AUCH'],
      });

      expect(appel.messages).toMatchObject([
        { metadata: { lignesDirectricesDeGestionAdaptations: ['TJ  AUCH'] } },
      ]);
    });

    it('carries the juridictions added to the adaptation and removed from it for the journal', () => {
      const appel = AppelACandidatures.from({
        document: null,
        ...specific,
        hasCandidatures: false,
        id: 'appel',
        lignesDirectricesDeGestionAdaptations: ['CA  AGEN'],
        status: 'UNPUBLISHED',
        targetJuridictions: ['CA  AGEN', 'TJ  AUCH'],
      });

      appel.update({
        ...specific,
        actor: AGENT,
        lignesDirectricesDeGestionAdaptations: ['TJ  AUCH'],
        targetJuridictions: ['CA  AGEN', 'TJ  AUCH'],
        today: TODAY,
      });

      expect(appel.messages).toMatchObject([
        {
          adaptations: { added: ['TJ  AUCH'], removed: ['CA  AGEN'] },
          fields: [{ change: 'CHANGED', field: 'LIGNES_DIRECTRICES_DE_GESTION_ADAPTATION' }],
        },
      ]);
    });

    it.each([
      [
        'the juridictions',
        { lignesDirectricesDeGestionAdaptations: [], targetJuridictions: ['TJ  AUCH', 'TJ  CAHORS'] },
      ],
      [
        'the adaptation',
        { lignesDirectricesDeGestionAdaptations: ['TJ  AUCH'], targetJuridictions: ['TJ  AUCH'] },
      ],
    ] as const)('marks a text edited by hand outdated once %s it prints change', (_, changed) => {
      const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
      const appel = AppelACandidatures.from({
        ...specific,
        ...dates,
        document: { isEdited: true, isGenerated: true, status: 'DRAFT' },
        hasCandidatures: false,
        id: 'appel',
        lignesDirectricesDeGestionAdaptations: [],
        status: 'UNPUBLISHED',
        targetJuridictions: ['TJ  AUCH'],
      });

      appel.update({ ...specific, ...dates, ...changed, actor: AGENT, today: TODAY });

      expect(appel.messages).toMatchObject([{ editedText: 'OUTDATED' }]);
    });

    it('drops from the adaptation a juridiction removed from the targets', () => {
      const appel = AppelACandidatures.from({
        document: null,
        ...specific,
        hasCandidatures: false,
        id: 'appel',
        lignesDirectricesDeGestionAdaptations: ['CA  AGEN'],
        status: 'UNPUBLISHED',
        targetJuridictions: ['CA  AGEN', 'TJ  AUCH'],
      });

      appel.update({
        ...specific,
        actor: AGENT,
        lignesDirectricesDeGestionAdaptations: ['CA  AGEN'],
        targetJuridictions: ['TJ  AUCH'],
        today: TODAY,
      });

      expect(appel.messages).toMatchObject([
        {
          adaptations: { added: [], removed: ['CA  AGEN'] },
          fields: [
            { change: 'REMOVED', field: 'TARGET_JURIDICTIONS' },
            { change: 'REMOVED', field: 'LIGNES_DIRECTRICES_DE_GESTION_ADAPTATION' },
          ],
          metadata: { lignesDirectricesDeGestionAdaptations: [] },
        },
      ]);
    });

    it('refuses an appel that targets no juridiction', () => {
      expect(() => AppelACandidatures.create({ ...specific, targetJuridictions: [] })).toThrow(
        MissingTargetJuridiction,
      );
    });

    it('refuses a juridiction that an appel cannot target', () => {
      expect(() =>
        AppelACandidatures.create({ ...specific, targetJuridictions: ['CA  AGEN', 'TGI AUCH'] }),
      ).toThrow(UntargetableJuridiction);
    });

    it('keeps each juridiction once', () => {
      const appel = AppelACandidatures.create({
        ...specific,
        targetJuridictions: ['TJ  AUCH', 'CA  AGEN', 'TJ  AUCH'],
      });

      expect(appel.messages).toMatchObject([{ metadata: { targetJuridictions: ['CA  AGEN', 'TJ  AUCH'] } }]);
    });

    it('keeps a juridiction removed since the appel targeted it', () => {
      const appel = AppelACandidatures.from({
        document: null,
        ...specific,
        hasCandidatures: false,
        id: 'appel',
        status: 'UNPUBLISHED',
        targetJuridictions: ['TSA MAMOUDZOU'],
      });

      appel.update({
        ...specific,
        actor: AGENT,
        comment: 'Corrigé',
        targetJuridictions: ['TSA MAMOUDZOU', 'CA  AGEN'],
        today: TODAY,
      });

      expect(appel.messages).toMatchObject([
        {
          fields: [
            { change: 'ADDED', field: 'TARGET_JURIDICTIONS' },
            { change: 'ADDED', field: 'COMMENT' },
          ],
        },
      ]);
    });

    it('notes nothing when the juridictions read come back in another order', () => {
      const appel = AppelACandidatures.from({
        document: null,
        ...specific,
        hasCandidatures: false,
        id: 'appel',
        status: 'UNPUBLISHED',
        targetJuridictions: ['TJ  AUCH', 'CA  AGEN'],
      });

      appel.update({ ...specific, actor: AGENT, targetJuridictions: ['CA  AGEN', 'TJ  AUCH'], today: TODAY });

      expect(appel.messages).toEqual([]);
    });
  });

  describe('a general appel', () => {
    it('targets no fonction nor juridiction whatever is sent', () => {
      const appel = AppelACandidatures.create({
        ...metadata,
        authorId: 'author',
        createdOn: new DateOnly(2026, 11, 25),
        knownJuridictions: KNOWN_JURIDICTIONS,
        knownPostesProfiles: [],
        lignesDirectricesDeGestionAdaptations: ['CA  AGEN'],
        targetJuridictions: ['CA  AGEN'],
        targetPostes: [poste('CONSEILLER')],
      });

      expect(appel.messages).toMatchObject([
        { metadata: { lignesDirectricesDeGestionAdaptations: [], targetJuridictions: [], targetPostes: [] } },
      ]);
    });

    it('refuses an appel that targets no type of juridiction', () => {
      expect(() =>
        AppelACandidatures.create({
          ...NOTHING_KNOWN,
          ...metadata,
          authorId: 'author',
          createdOn: new DateOnly(2026, 11, 25),
          targetJuridictionTypes: [],
        }),
      ).toThrow(MissingTargetJuridictionType);
    });

    it('keeps each type of juridiction once in the order of the form', () => {
      const appel = AppelACandidatures.create({
        ...NOTHING_KNOWN,
        ...metadata,
        authorId: 'author',
        createdOn: new DateOnly(2026, 11, 25),
        targetJuridictionTypes: ['TRIBUNAL_JUDICIAIRE', 'COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
      });

      expect(appel.messages).toMatchObject([
        { metadata: { targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'] } },
      ]);
    });

    it('keeps no type of juridiction once it becomes another type of appel', () => {
      const appel = AppelACandidatures.create({
        ...NOTHING_KNOWN,
        ...metadata,
        authorId: 'author',
        createdOn: new DateOnly(2026, 11, 25),
        targetPostes: [poste('CONSEILLER')],
        type: 'CCASS',
      });

      expect(appel.messages).toMatchObject([{ metadata: { targetJuridictionTypes: [] } }]);
    });

    it('sends its validated document back to draft once a type of juridiction is unchecked', () => {
      const dates = { deadline: new DateOnly(2027, 1, 15), publishedOn: new DateOnly(2026, 12, 7) };
      const appel = AppelACandidatures.from({
        ...metadata,
        ...dates,
        document: { isEdited: false, isGenerated: true, status: 'VALIDATED' },
        hasCandidatures: false,
        id: 'appel',
        status: 'UNPUBLISHED',
      });

      appel.update({
        ...NOTHING_KNOWN,
        ...metadata,
        ...dates,
        actor: AGENT,
        targetJuridictionTypes: ['TRIBUNAL_JUDICIAIRE'],
        today: TODAY,
      });

      expect(appel.messages).toMatchObject([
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
    knownPostesProfiles: [],
    targetJuridictionTypes: [],
    type: 'SPECIFIC',
  } as const;
  const updated = (before: string[], after: string[]) => {
    const appel = AppelACandidatures.from({
      document: null,
      ...specific,
      hasCandidatures: false,
      id: 'appel',
      status: 'UNPUBLISHED',
      targetJuridictions: before,
    });
    appel.update({ ...specific, actor: AGENT, targetJuridictions: after, today: TODAY });
    return appel.messages;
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
  it('lists the postes of an appel for the Cour de cassation in their order', () => {
    expect(
      targetLabelOf({
        targetJuridictions: [],
        targetJuridictionTypes: [],
        targetPostes: [
          poste('CONSEILLER', { profiled: true }),
          poste('PRESIDENT_DE_CHAMBRE', { chambre: 'SOCIALE' }),
          poste('PREMIER_PRESIDENT'),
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
    'names the types of juridictions %j of a general appel as %j',
    (targetJuridictionTypes, label) => {
      expect(
        targetLabelOf({
          targetJuridictions: [],
          targetJuridictionTypes,
          targetPostes: [],
          type: 'GENERAL',
        }),
      ).toBe(label);
    },
  );

  it('lists the juridictions of a specific appel', () => {
    expect(
      targetLabelOf({
        targetJuridictions: [{ label: "Cour d'appel d'Agen" }, { label: "Tribunal judiciaire d'Auch" }],
        targetJuridictionTypes: [],
        targetPostes: [],
        type: 'SPECIFIC',
      }),
    ).toBe("Cour d'appel d'Agen et Tribunal judiciaire d'Auch");
  });

  it('names the first three juridictions and counts the others', () => {
    expect(
      targetLabelOf({
        targetJuridictions: ['A', 'B', 'C', 'D', 'E'].map((label) => ({ label })),
        targetJuridictionTypes: [],
        targetPostes: [],
        type: 'SPECIFIC',
      }),
    ).toBe('A, B, C et 2 autres');
  });

  it('names a fourth juridiction rather than counting a single other', () => {
    expect(
      targetLabelOf({
        targetJuridictions: ['A', 'B', 'C', 'D'].map((label) => ({ label })),
        targetJuridictionTypes: [],
        targetPostes: [],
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

describe('postePrecisionLabelOf', () => {
  it.each([
    ['CONSEILLER', 'Précision du poste profilé de conseiller'],
    ['AUDITEUR_PREMIER_GRADE', "Précision du poste profilé d'auditeur 1er grade"],
  ] as const)('names the precision of a profiled %s', (fonction, label) => {
    const line = poste(fonction, { profiled: true });

    expect(postePrecisionLabelOf(line, [line, poste('CONSEILLER_REFERENDAIRE', { profiled: true })])).toBe(
      label,
    );
  });

  it('numbers the profiled postes of a fonction in their order', () => {
    const lines = [
      poste('CONSEILLER'),
      poste('CONSEILLER', { id: 'sri', profiled: true }),
      poste('CONSEILLER', { id: 'scd', profiled: true }),
    ];

    expect(lines.slice(1).map((line) => postePrecisionLabelOf(line, lines))).toEqual([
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

describe('the title of the page of an appel', () => {
  it.each([
    [
      {
        juridictions: [],
        targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
        targetPostes: [],
        type: 'GENERAL',
      },
      "Premier président de cour d'appel et président de tribunal judiciaire",
    ],
    [
      {
        juridictions: [],
        targetJuridictionTypes: ['TRIBUNAL_JUDICIAIRE'],
        targetPostes: [],
        type: 'GENERAL',
      },
      'Président de tribunal judiciaire',
    ],
    [
      {
        juridictions: [{ typeJur: 'TJ' }],
        targetJuridictionTypes: [],
        targetPostes: [],
        type: 'SPECIFIC',
      },
      'Président de tribunal judiciaire',
    ],
    [
      {
        juridictions: [{ typeJur: 'TJ' }, { typeJur: 'CA' }, { typeJur: 'TJ' }],
        targetJuridictionTypes: [],
        targetPostes: [],
        type: 'SPECIFIC',
      },
      "Premier président de cour d'appel et président de tribunal judiciaire",
    ],
    [
      {
        juridictions: [{ typeJur: 'TSA' }, { typeJur: 'TPI' }],
        targetJuridictionTypes: [],
        targetPostes: [],
        type: 'SPECIFIC',
      },
      "Président de tribunal supérieur d'appel et président de tribunal de première instance",
    ],
    [
      {
        juridictions: [],
        targetJuridictionTypes: [],
        targetPostes: [{ fonction: 'PREMIER_PRESIDENT' }, { fonction: 'CONSEILLER' }],
        type: 'CCASS',
      },
      'Premier président et conseiller',
    ],
    [
      {
        juridictions: [],
        targetJuridictionTypes: [],
        targetPostes: [
          { fonction: 'CONSEILLER' },
          { fonction: 'PRESIDENT_DE_CHAMBRE' },
          { fonction: 'PRESIDENT_DE_CHAMBRE' },
          { fonction: 'CONSEILLER' },
        ],
        type: 'CCASS',
      },
      'Président de chambre et conseiller',
    ],
  ] as const)('names the fonctions of %j as %j', (appel, title) => {
    expect(appelACandidaturesTitleOf(appel)).toBe(title);
  });
});

describe('a change of an appel', () => {
  it('asks for a confirmation only once the appel is published', () => {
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
    'keeps online an appel the candidates see: $status from $before to $publishedOn',
    ({ allowed, before, publishedOn, status }) => {
      const change = () => ensureStaysOnline({ publishedOn: before, status }, publishedOn, TODAY);

      if (allowed) expect(change).not.toThrow();
      else expect(change).toThrow(OnlineAppelPostponed);
    },
  );
});

describe('the candidatures of an appel', () => {
  it.each([
    ['a published appel', { hasCandidatures: false, status: 'PUBLISHED' }, true],
    [
      'an unpublished appel that never received one',
      { hasCandidatures: false, status: 'UNPUBLISHED' },
      false,
    ],
    ['an unpublished appel that holds some', { hasCandidatures: true, status: 'UNPUBLISHED' }, true],
  ] as const)('decides whether to list those of %s', (_name, appel, listed) => {
    expect(canListCandidatures(appel)).toBe(listed);
  });
});

describe('a change of type', () => {
  it.each([
    ['a text edited by hand', { isEdited: true }, true],
    ['a text that follows the appel', { isEdited: false }, false],
    ['no document', null, false],
  ] as const)('warns before it discards %s', (_text, document, warned) => {
    expect(typeChangeDiscardsText(document)).toBe(warned);
  });
});

describe('the deletion of an appel', () => {
  const unpublished = { documentStatus: null, hasCandidatures: false, status: 'UNPUBLISHED' } as const;
  const published = { ...unpublished, status: 'PUBLISHED' } as const;

  it.each([
    ['an agent', 'an unpublished appel', AGENT, unpublished, true],
    ['an agent', 'a published appel', AGENT, published, false],
    ['an administrator', 'a published appel', ADMIN, published, true],
    [
      'an administrator',
      'an appel that received a candidature',
      ADMIN,
      { ...unpublished, hasCandidatures: true },
      false,
    ],
    [
      'an administrator',
      'an appel whose document is validated',
      ADMIN,
      { ...unpublished, documentStatus: 'VALIDATED' },
      true,
    ],
    [
      'an administrator',
      'an appel whose document the president signed',
      ADMIN,
      { ...unpublished, documentStatus: 'SIGNED' },
      true,
    ],
    [
      'an administrator',
      'an appel published with its document',
      ADMIN,
      { ...published, documentStatus: 'PUBLISHED' },
      true,
    ],
  ] as const)('tells whether %s may delete %s', (_actor, _appel, actor, appel, allowed) => {
    expect(canDelete(appel, actor)).toBe(allowed);
  });

  it('explains to an agent that an appel which received a candidature stays', () => {
    expect(deletionRefusalOf({ ...unpublished, hasCandidatures: true }, AGENT)).toBe(
      APPEL_WITH_CANDIDATURES_KEPT,
    );
  });
});

describe('the heading of the page of an appel', () => {
  it.each([
    ['GENERAL', 'Appel à candidatures général'],
    ['SPECIFIC', 'Appel à candidatures spécifique'],
    ['CCASS', 'Appel à candidatures de la Cour de cassation'],
  ] as const)('names a %s appel %j', (type, heading) => {
    expect(appelACandidaturesHeadingOf(type)).toBe(heading);
  });
});

describe('the label of an appel in the action log', () => {
  it('names it by its type and the time of its creation in Paris', () => {
    expect(
      appelACandidaturesLogLabelOf({ createdAt: new Date('2026-12-09T23:32:00.000Z'), type: 'SPECIFIC' }),
    ).toBe('Appel à candidatures spécifique créé le 10/12/2026 à 00:32');
  });

  it('names a deleted appel by the time of its creation only', () => {
    expect(deletedAppelACandidaturesLogLabelOf({ createdAt: new Date('2026-12-09T14:32:00.000Z') })).toBe(
      'Appel à candidatures créé le 09/12/2026 à 15:32 (supprimé)',
    );
  });
});
