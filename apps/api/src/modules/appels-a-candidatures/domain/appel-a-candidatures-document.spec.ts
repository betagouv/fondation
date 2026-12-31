import { DateOnly } from '../../../utils/date-only';

import {
  type AppelACandidaturesAction,
  type AppelACandidaturesField,
  type AppelACandidaturesFieldChange,
  type AppelACandidaturesStatus,
  type AppelACandidaturesType,
  DeadlineBeforePublication,
  DocumentDatesRequired,
  PrecisionRepeated,
  PrecisionRequired,
  OnlineAppelPostponed,
  PublishedAppelLocked,
  SignedDocumentLocked,
} from './appel-a-candidatures';
import { FONCTIONS_DES_DESTINATAIRES, type Destinataire } from './appel-a-candidatures-destinataires';
import {
  AppelACandidaturesDocument,
  AppelACandidaturesDocumentDeleted,
  type AppelACandidaturesDocumentStatus,
  appelACandidaturesDocumentSummaryOf,
  AppelACandidaturesDocumentValidated,
  type AppelACandidaturesSignataire,
  AppelAlreadySigned,
  canEditDocument,
  canGenerateDocument,
  DocumentAlreadyGenerated,
  DocumentLocked,
  documentStatusOf,
  documentStatusSinceOf,
  documentTraceOf,
  DocumentValidationRefused,
  MissingDocument,
  PastAppelDocument,
  printedMetadataOf,
  PublishedDocumentKept,
  signataireChoicesOf,
  signataireOf,
  SignataireRefused,
} from './appel-a-candidatures-document';
import type { TargetPoste } from './target-poste';

const TODAY = new DateOnly(2026, 12, 2);
const PUBLISHED_ON = new DateOnly(2026, 12, 7);
const DEADLINE = new DateOnly(2027, 1, 15);
const NO_TYPE = { typeAfter: null, typeBefore: null };
const AGENT = { fonctionAuCsm: 'AGENT_DU_POLE_NOMINATION', id: 'agent', isAdmin: false } as const;
const SG = { fonctionAuCsm: 'SECRETAIRE_GENERAL', id: 'sg', isAdmin: false } as const;
const SGA = { fonctionAuCsm: 'SECRETAIRE_GENERAL_ADJOINT', id: 'sga', isAdmin: false } as const;
const ADMIN = { fonctionAuCsm: null, id: 'admin', isAdmin: true } as const;
type Appel = {
  deadline: DateOnly | null;
  id: string;
  publishedOn: DateOnly | null;
  signed: boolean;
  status: AppelACandidaturesStatus;
  targetPostes: readonly TargetPoste[];
  type: AppelACandidaturesType;
};

function profiled(precision: string | null): TargetPoste[] {
  return [
    {
      adaptsLignesDirectricesDeGestion: false,
      chambre: null,
      fonction: 'CONSEILLER',
      id: 'conseiller',
      posteProfileId: null,
      precision,
      profiled: true,
    },
    {
      adaptsLignesDirectricesDeGestion: false,
      chambre: null,
      fonction: 'CONSEILLER_REFERENDAIRE',
      id: 'referendaire',
      posteProfileId: null,
      precision: null,
      profiled: false,
    },
  ];
}
type Document = {
  date: DateOnly;
  destinataires: readonly Destinataire[];
  html: string | null;
  signataire: AppelACandidaturesSignataire;
  status: AppelACandidaturesDocumentStatus;
};

const APPEL: Appel = {
  deadline: DEADLINE,
  id: 'appel',
  publishedOn: PUBLISHED_ON,
  signed: false,
  status: 'UNPUBLISHED',
  targetPostes: [],
  type: 'SPECIFIC',
};
const DESTINATAIRES: Destinataire[] = FONCTIONS_DES_DESTINATAIRES.map((fonction) => ({
  fonction,
  gender: 'MALE',
}));
const DRAFT: Document = {
  date: TODAY,
  destinataires: DESTINATAIRES,
  html: null,
  signataire: 'PRESIDENT_SIEGE',
  status: 'DRAFT',
};
const NO_KNOWN_POSTE = { knownPostesProfiles: [] };
const DATES = {
  date: TODAY,
  deadline: DEADLINE,
  precisions: [],
  publishedOn: PUBLISHED_ON,
  signataire: null,
};
const METADATA = {
  date: TODAY,
  deadline: DEADLINE,
  destinataires: DESTINATAIRES,
  publishedOn: PUBLISHED_ON,
  signataire: 'PRESIDENT_SIEGE',
  targetPostes: [],
};

function documentOf(props: { appel?: Partial<Appel>; document?: Partial<Document> | null }) {
  return AppelACandidaturesDocument.from({
    appel: { ...APPEL, ...props.appel },
    document: props.document === null ? null : { ...DRAFT, ...props.document },
    proposedDestinataires: DESTINATAIRES,
  });
}

describe('canGenerateDocument', () => {
  it.each([
    { appel: APPEL, document: null, expected: true },
    { appel: { ...APPEL, status: 'PUBLISHED' }, document: null, expected: false },
    { appel: APPEL, document: { status: 'DRAFT' }, expected: false },
  ] as const)(
    'offers to generate a document for an ongoing unpublished appel without one: $appel.status $document',
    ({ appel, document, expected }) => {
      expect(canGenerateDocument(appel, document, TODAY)).toBe(expected);
    },
  );
});

describe('signataireOf', () => {
  it.each([
    { chosen: 'PRESIDENT_SUPPLEANT_SIEGE', expected: 'PRESIDENT_SUPPLEANT_SIEGE', type: 'CCASS' },
    { chosen: 'PRESIDENT_SUPPLEANT_SIEGE', expected: 'PRESIDENT_SIEGE', type: 'SPECIFIC' },
    { chosen: 'PRESIDENT_SIEGE', expected: 'PRESIDENT_SIEGE', type: 'GENERAL' },
  ] as const)('signs a $type appel by $expected for $chosen', ({ chosen, expected, type }) => {
    expect(signataireOf(type, chosen)).toBe(expected);
  });
});

describe('printedMetadataOf', () => {
  it.each([
    ['CCASS', ['date', 'deadline', 'destinataires', 'precisions', 'signataire']],
    ['GENERAL', ['date', 'deadline', 'destinataires', 'signataire']],
  ] as const)('tells the metadata the template of a %s appel prints', (type, printed) => {
    expect(printedMetadataOf(type)).toEqual(printed);
  });
});

describe('signataireChoicesOf', () => {
  it('offers both titles of an appel of the Cour de cassation with the president first even without a holder', () => {
    expect(
      signataireChoicesOf('CCASS', [
        { firstName: 'paul', fonctionAuCsm: 'PRESIDENT_SUPPLEANT_SIEGE', gender: 'MALE', lastName: 'Martin' },
      ]),
    ).toEqual([
      {
        id: 'PRESIDENT_SIEGE',
        label: "Président(e) de la formation du siège : aucun compte n'a ce titre",
      },
      {
        id: 'PRESIDENT_SUPPLEANT_SIEGE',
        label: 'Président suppléant de la formation du siège : Paul\u00A0MARTIN',
      },
    ]);
  });

  it('offers no choice for another appel', () => {
    expect(
      signataireChoicesOf('GENERAL', [
        { firstName: 'Claire', fonctionAuCsm: 'PRESIDENT_SIEGE', gender: 'FEMALE', lastName: 'Dupont' },
      ]),
    ).toEqual([]);
  });
});

describe('AppelACandidaturesDocument', () => {
  describe('generate', () => {
    it('confirms the dates of the appel that the document prints', () => {
      const document = documentOf({ appel: { deadline: null }, document: null });

      document.generate({ ...NO_KNOWN_POSTE, ...DATES, actor: AGENT, today: TODAY });

      expect(document.messages).toMatchObject([
        {
          authorId: 'agent',
          fields: [{ ...NO_TYPE, change: 'ADDED', dateAfter: DEADLINE, dateBefore: null, field: 'DEADLINE' }],
          metadata: METADATA,
        },
      ]);
    });

    it.each([
      { deadline: null, publishedOn: PUBLISHED_ON },
      { deadline: DEADLINE, publishedOn: null },
    ])('requires both dates of the appel: %o', (dates) => {
      expect(() =>
        documentOf({ document: null }).generate({
          ...NO_KNOWN_POSTE,
          ...DATES,
          ...dates,
          actor: AGENT,
          today: TODAY,
        }),
      ).toThrow(DocumentDatesRequired);
    });

    it('refuses a deadline before the publication', () => {
      expect(() =>
        documentOf({ document: null }).generate({
          ...NO_KNOWN_POSTE,
          ...DATES,
          actor: AGENT,
          deadline: new DateOnly(2026, 12, 6),
          today: TODAY,
        }),
      ).toThrow(DeadlineBeforePublication);
    });

    it('prints the civilities changed last on a document', () => {
      const document = documentOf({ document: null });

      document.generate({ ...NO_KNOWN_POSTE, ...DATES, actor: AGENT, today: TODAY });

      expect(document.messages).toMatchObject([{ metadata: { destinataires: DESTINATAIRES } }]);
    });

    it('accepts a deadline on the day itself since candidates may still apply', () => {
      const document = documentOf({ document: null });

      document.generate({
        ...NO_KNOWN_POSTE,
        actor: AGENT,
        date: TODAY,
        deadline: TODAY,
        precisions: [],
        publishedOn: new DateOnly(2026, 11, 20),
        signataire: null,
        today: TODAY,
      });

      expect(document.messages).toHaveLength(1);
    });

    it('refuses a deadline already over', () => {
      expect(() =>
        documentOf({ document: null }).generate({
          ...NO_KNOWN_POSTE,
          actor: AGENT,
          date: TODAY,
          deadline: new DateOnly(2026, 12, 1),
          precisions: [],
          publishedOn: new DateOnly(2026, 11, 20),
          signataire: null,
          today: TODAY,
        }),
      ).toThrow(PastAppelDocument);
    });

    it('refuses a published appel', () => {
      expect(() =>
        documentOf({ appel: { status: 'PUBLISHED' }, document: null }).generate({
          ...NO_KNOWN_POSTE,
          ...DATES,
          actor: AGENT,
          today: TODAY,
        }),
      ).toThrow(PublishedAppelLocked);
    });

    it('refuses an appel whose version signed by the president stands for its document', () => {
      expect(() =>
        documentOf({ appel: { signed: true }, document: null }).generate({
          ...NO_KNOWN_POSTE,
          ...DATES,
          actor: AGENT,
          today: TODAY,
        }),
      ).toThrow(AppelAlreadySigned);
    });

    it('refuses an appel that already has its document', () => {
      expect(() =>
        documentOf({}).generate({ ...NO_KNOWN_POSTE, ...DATES, actor: AGENT, today: TODAY }),
      ).toThrow(DocumentAlreadyGenerated);
    });

    it('requires the precision of each profiled poste since the document prints it', () => {
      const document = documentOf({
        appel: { targetPostes: profiled(null), type: 'CCASS' },
        document: null,
      });

      expect(() =>
        document.generate({
          ...NO_KNOWN_POSTE,
          ...DATES,
          actor: AGENT,
          precisions: [{ id: 'conseiller', precision: '  ' }],
          today: TODAY,
        }),
      ).toThrow(PrecisionRequired);
    });

    it('refuses the precision of a profiled poste typed as that of another poste of its fonction', () => {
      const document = documentOf({
        appel: {
          targetPostes: [...profiled(null), { ...profiled('chargé de mission')[0]!, id: 'other-conseiller' }],
          type: 'CCASS',
        },
        document: null,
      });

      expect(() =>
        document.generate({
          ...NO_KNOWN_POSTE,
          ...DATES,
          actor: AGENT,
          precisions: [{ id: 'conseiller', precision: 'chargé de mission' }],
          today: TODAY,
        }),
      ).toThrow(PrecisionRepeated);
    });

    it('names the known profiled poste a precision typed names', () => {
      const document = documentOf({
        appel: { targetPostes: profiled(null), type: 'CCASS' },
        document: null,
      });

      document.generate({
        ...DATES,
        actor: AGENT,
        knownPostesProfiles: [{ fonction: 'CONSEILLER', id: 'sri', precision: 'Chef du SRI' }],
        precisions: [{ id: 'conseiller', precision: 'chef du SRI' }],
        today: TODAY,
      });

      const [conseiller, referendaire] = profiled('chef du SRI');
      expect(document.messages).toMatchObject([
        { metadata: { targetPostes: [{ ...conseiller, posteProfileId: 'sri' }, referendaire] } },
      ]);
    });

    it('confirms the precision typed for a profiled poste as that of the appel', () => {
      const document = documentOf({
        appel: { targetPostes: profiled(null), type: 'CCASS' },
        document: null,
      });

      document.generate({
        ...NO_KNOWN_POSTE,
        ...DATES,
        actor: AGENT,
        precisions: [{ id: 'conseiller', precision: ' chargé de mission ' }],
        today: TODAY,
      });

      expect(document.messages).toMatchObject([
        {
          fields: [{ field: 'POSTE_PRECISION' }],
          metadata: { targetPostes: profiled('chargé de mission') },
          precisions: [{ change: 'ADDED', line: { id: 'conseiller' } }],
        },
      ]);
    });

    it('keeps the precision a profiled poste already has', () => {
      const document = documentOf({
        appel: { targetPostes: profiled('chargé de mission'), type: 'CCASS' },
        document: null,
      });

      document.generate({ ...NO_KNOWN_POSTE, ...DATES, actor: AGENT, today: TODAY });

      expect(document.messages).toMatchObject([{ fields: [], precisions: [] }]);
    });

    it('lets the président suppléant sign an appel of the Cour de cassation', () => {
      const document = documentOf({ appel: { type: 'CCASS' }, document: null });

      document.generate({
        ...NO_KNOWN_POSTE,
        ...DATES,
        actor: AGENT,
        signataire: 'PRESIDENT_SUPPLEANT_SIEGE',
        today: TODAY,
      });

      expect(document.messages).toMatchObject([{ metadata: { signataire: 'PRESIDENT_SUPPLEANT_SIEGE' } }]);
    });

    it('refuses the président suppléant for another appel', () => {
      expect(() =>
        documentOf({ document: null }).generate({
          ...NO_KNOWN_POSTE,
          ...DATES,
          actor: AGENT,
          signataire: 'PRESIDENT_SUPPLEANT_SIEGE',
          today: TODAY,
        }),
      ).toThrow(SignataireRefused);
    });
  });

  describe('update', () => {
    it('keeps the history quiet when nothing changes', () => {
      const document = documentOf({});

      document.update({ ...NO_KNOWN_POSTE, ...DATES, actor: AGENT, today: TODAY });

      expect(document.messages).toEqual([]);
    });

    it('records the date of the document and keeps a text that follows the appel', () => {
      const document = documentOf({});
      const date = new DateOnly(2026, 12, 3);

      document.update({ ...NO_KNOWN_POSTE, ...DATES, actor: AGENT, date, today: TODAY });

      expect(document.messages).toMatchObject([
        {
          fields: [{ change: 'CHANGED', dateAfter: date, dateBefore: TODAY, field: 'DOCUMENT_DATE' }],
          html: undefined,
        },
      ]);
    });

    it('generates again a text edited by hand with the new metadata', () => {
      const document = documentOf({ document: { html: '<p>Texte</p>' } });

      document.update({
        ...NO_KNOWN_POSTE,
        ...DATES,
        actor: AGENT,
        deadline: new DateOnly(2027, 1, 20),
        today: TODAY,
      });

      expect(document.messages).toMatchObject([
        { fields: [{ field: 'DEADLINE' }, { field: 'DOCUMENT_TEXT' }], html: null },
      ]);
    });

    it('keeps a text edited by hand when a date it does not print changes', () => {
      const document = documentOf({ document: { html: '<p>Texte</p>' } });

      document.update({
        ...NO_KNOWN_POSTE,
        ...DATES,
        actor: AGENT,
        publishedOn: new DateOnly(2026, 12, 8),
        today: TODAY,
      });

      expect(document.messages).toMatchObject([{ fields: [{ field: 'PUBLISHED_ON' }], html: undefined }]);
    });

    it.each(['CCASS', 'GENERAL', 'SPECIFIC'] as const)(
      'generates again the text of a %s appel whose date changes since its template prints it',
      (type) => {
        const document = documentOf({ appel: { type }, document: { html: '<p>Texte</p>' } });

        document.update({
          ...NO_KNOWN_POSTE,
          ...DATES,
          actor: AGENT,
          date: new DateOnly(2026, 12, 3),
          today: TODAY,
        });

        expect(document.messages).toMatchObject([
          { fields: [{ field: 'DOCUMENT_DATE' }, { field: 'DOCUMENT_TEXT' }], html: null },
        ]);
      },
    );

    it('generates again a text edited by hand once its signataire changes', () => {
      const document = documentOf({ appel: { type: 'CCASS' }, document: { html: '<p>Texte</p>' } });

      document.update({
        ...NO_KNOWN_POSTE,
        ...DATES,
        actor: AGENT,
        signataire: 'PRESIDENT_SUPPLEANT_SIEGE',
        today: TODAY,
      });

      expect(document.messages).toMatchObject([
        {
          fields: [{ field: 'DOCUMENT_SIGNATAIRE' }, { field: 'DOCUMENT_TEXT' }],
          html: null,
          metadata: { signataire: 'PRESIDENT_SUPPLEANT_SIEGE' },
        },
      ]);
    });

    it('generates again a text edited by hand once a precision it prints changes', () => {
      const document = documentOf({
        appel: { targetPostes: profiled('chargé de mission'), type: 'CCASS' },
        document: { html: '<p>Texte</p>' },
      });

      document.update({
        ...NO_KNOWN_POSTE,
        ...DATES,
        actor: AGENT,
        precisions: [{ id: 'conseiller', precision: 'affecté au service de documentation' }],
        today: TODAY,
      });

      expect(document.messages).toMatchObject([
        {
          fields: [{ field: 'POSTE_PRECISION' }, { field: 'DOCUMENT_TEXT' }],
          html: null,
          precisions: [{ change: 'CHANGED', line: { id: 'conseiller' } }],
        },
      ]);
    });

    it('keeps the history quiet for a président suppléant kept by an appel no longer of the Cour de cassation', () => {
      const document = documentOf({ document: { signataire: 'PRESIDENT_SUPPLEANT_SIEGE' } });

      document.update({ ...NO_KNOWN_POSTE, ...DATES, actor: AGENT, today: TODAY });

      expect(document.messages).toEqual([]);
    });

    it('refuses an agent a published appel', () => {
      expect(() =>
        documentOf({ appel: { status: 'PUBLISHED' }, document: { status: 'PUBLISHED' } }).update({
          ...NO_KNOWN_POSTE,
          ...DATES,
          actor: AGENT,
          date: new DateOnly(2026, 11, 21),
          today: TODAY,
        }),
      ).toThrow(PublishedAppelLocked);
    });

    it.each([
      {
        changed: { date: new DateOnly(2026, 11, 21) },
        expected: { backToDraft: true, signedVersionOutdated: true },
        status: 'PUBLISHED',
      },
      {
        changed: { publishedOn: new DateOnly(2026, 12, 8) },
        expected: { backToDraft: false, signedVersionOutdated: false },
        status: 'PUBLISHED',
      },
      {
        changed: { date: new DateOnly(2026, 11, 21) },
        expected: { backToDraft: true, signedVersionOutdated: false },
        status: 'DRAFT',
      },
    ] as const)(
      'has the $status document of a published appel signed again only once what it prints changes: $changed',
      ({ changed, expected, status }) => {
        const document = documentOf({ appel: { status: 'PUBLISHED' }, document: { status } });

        document.update({ ...NO_KNOWN_POSTE, ...DATES, ...changed, actor: ADMIN, today: TODAY });

        expect(document.messages).toMatchObject([expected]);
      },
    );

    it.each([
      { backToDraft: true, changed: { date: new DateOnly(2026, 11, 21) } },
      { backToDraft: false, changed: { publishedOn: new DateOnly(2026, 12, 8) } },
    ])(
      'sends a validated document back to draft only once what it prints changes: $changed',
      ({ backToDraft, changed }) => {
        const document = documentOf({ document: { status: 'VALIDATED' } });

        document.update({ ...NO_KNOWN_POSTE, ...DATES, ...changed, actor: AGENT, today: TODAY });

        expect(document.messages).toMatchObject([{ backToDraft }]);
      },
    );

    it('refuses an administrator to postpone an appel the candidates already see', () => {
      const online = documentOf({
        appel: { publishedOn: TODAY, status: 'PUBLISHED' },
        document: { status: 'PUBLISHED' },
      });

      expect(() =>
        online.update({
          ...NO_KNOWN_POSTE,
          ...DATES,
          actor: ADMIN,
          publishedOn: new DateOnly(2026, 12, 3),
          today: TODAY,
        }),
      ).toThrow(OnlineAppelPostponed);
    });

    it('asks for the publication date it prints rather than refusing to take an online appel off', () => {
      const online = documentOf({
        appel: { publishedOn: TODAY, status: 'PUBLISHED' },
        document: { status: 'PUBLISHED' },
      });

      expect(() =>
        online.update({ ...NO_KNOWN_POSTE, ...DATES, actor: ADMIN, publishedOn: null, today: TODAY }),
      ).toThrow(DocumentDatesRequired);
    });

    it('refuses an appel without document', () => {
      expect(() =>
        documentOf({ document: null }).update({ ...NO_KNOWN_POSTE, ...DATES, actor: AGENT, today: TODAY }),
      ).toThrow(MissingDocument);
    });
  });

  describe('editText', () => {
    it('records the text edited by hand with the dates as they are', () => {
      const document = documentOf({});

      document.editText({ actor: AGENT, html: '<p>Texte</p>' });

      expect(document.messages).toMatchObject([
        { fields: [{ field: 'DOCUMENT_TEXT' }], html: '<p>Texte</p>', metadata: METADATA },
      ]);
    });

    it('records the text of an appel whose profiled poste lost its precision since', () => {
      const document = documentOf({
        appel: { targetPostes: profiled(null), type: 'CCASS' },
      });

      document.editText({ actor: AGENT, html: '<p>Texte</p>' });

      expect(document.messages).toMatchObject([{ html: '<p>Texte</p>', precisions: [] }]);
    });

    it('lets the text follow the appel again', () => {
      const document = documentOf({ document: { html: '<p>Texte</p>' } });

      document.editText({ actor: AGENT, html: null });

      expect(document.messages).toMatchObject([{ fields: [{ field: 'DOCUMENT_TEXT' }], html: null }]);
    });

    it.each([
      { appel: 'UNPUBLISHED', document: 'VALIDATED', signedVersionOutdated: false },
      { appel: 'PUBLISHED', document: 'PUBLISHED', signedVersionOutdated: true },
    ] as const)(
      'sends the $document document of an $appel appel back to draft once its text changes',
      ({ appel, document, signedVersionOutdated }) => {
        const edited = documentOf({ appel: { status: appel }, document: { status: document } });

        edited.editText({ actor: ADMIN, html: '<p>Texte</p>' });

        expect(edited.messages).toMatchObject([{ backToDraft: true, signedVersionOutdated }]);
      },
    );

    it('keeps the history quiet for the same text', () => {
      const document = documentOf({ document: { html: '<p>Texte</p>' } });

      document.editText({ actor: AGENT, html: '<p>Texte</p>' });

      expect(document.messages).toEqual([]);
    });
  });

  describe('changeDestinataires', () => {
    const destinataires = [{ fonction: 'DIRECTEUR_ENM', gender: 'FEMALE' }] as const;
    const changed = DESTINATAIRES.map((destinataire) =>
      destinataire.fonction === 'DIRECTEUR_ENM' ? destinataires[0] : destinataire,
    );

    it('generates again a text edited by hand', () => {
      const document = documentOf({ document: { html: '<p>Texte</p>' } });

      document.changeDestinataires({ actor: AGENT, destinataires });

      expect(document.messages).toMatchObject([
        {
          fields: [{ field: 'DOCUMENT_DESTINATAIRES' }, { field: 'DOCUMENT_TEXT' }],
          html: null,
          metadata: { destinataires: changed },
        },
      ]);
    });

    it('keeps following the appel with a generated text', () => {
      const document = documentOf({});

      document.changeDestinataires({ actor: AGENT, destinataires });

      expect(document.messages).toMatchObject([
        {
          fields: [{ field: 'DOCUMENT_DESTINATAIRES' }],
          html: undefined,
          metadata: { destinataires: changed },
        },
      ]);
    });

    it('records nothing for the civilities the document already prints', () => {
      const document = documentOf({});

      document.changeDestinataires({ actor: AGENT, destinataires: DESTINATAIRES });

      expect(document.messages).toEqual([]);
    });

    // another document may have changed another fonction since
    it('proposes to the next documents only the civility changed', () => {
      const document = documentOf({});

      document.changeDestinataires({ actor: AGENT, destinataires: changed });

      expect(document.messages).toMatchObject([{ changedDestinataires: destinataires }]);
    });
  });

  describe('validate', () => {
    it.each([SG, SGA, ADMIN])('lets the SG or their deputy or an administrator validate: $id', (actor) => {
      const document = documentOf({});

      document.validate({ actor, pdfId: 'pdf' });

      expect(document.messages).toEqual([new AppelACandidaturesDocumentValidated(actor.id, 'appel', 'pdf')]);
    });

    it('refuses an agent of the pôle nominations', () => {
      expect(() => documentOf({}).validate({ actor: AGENT, pdfId: 'pdf' })).toThrow(
        DocumentValidationRefused,
      );
    });

    it('refuses a document already validated', () => {
      expect(() =>
        documentOf({ document: { status: 'VALIDATED' } }).validate({ actor: SGA, pdfId: 'pdf' }),
      ).toThrow(DocumentValidationRefused);
    });

    it('lets a SGA validate the document a published appel has signed again', () => {
      const document = documentOf({ appel: { status: 'PUBLISHED' } });

      document.validate({ actor: SGA, pdfId: 'pdf' });

      expect(document.messages).toEqual([new AppelACandidaturesDocumentValidated('sga', 'appel', 'pdf')]);
    });
  });

  describe('delete', () => {
    it('deletes a draft', () => {
      const document = documentOf({});

      document.delete(AGENT);

      expect(document.messages).toEqual([new AppelACandidaturesDocumentDeleted('agent', 'appel')]);
    });

    it('refuses a validated document', () => {
      expect(() => documentOf({ document: { status: 'VALIDATED' } }).delete(ADMIN)).toThrow(DocumentLocked);
    });

    it('keeps the document of a published appel even in draft', () => {
      expect(() => documentOf({ appel: { status: 'PUBLISHED' } }).delete(ADMIN)).toThrow(
        PublishedDocumentKept,
      );
    });
  });

  describe('once the president signed it', () => {
    const signed = () => documentOf({ document: { status: 'SIGNED' } });

    it('is no longer editable since the signed version would no longer be its text', () => {
      expect(canEditDocument(APPEL, { status: 'SIGNED' }, ADMIN)).toBe(false);
    });

    it.each([
      [
        'update',
        (document: AppelACandidaturesDocument) =>
          document.update({ ...NO_KNOWN_POSTE, ...DATES, actor: AGENT, today: TODAY }),
      ],
      [
        'editText',
        (document: AppelACandidaturesDocument) => document.editText({ actor: AGENT, html: '<p>Texte</p>' }),
      ],
      [
        'changeDestinataires',
        (document: AppelACandidaturesDocument) =>
          document.changeDestinataires({
            actor: AGENT,
            destinataires: [{ fonction: 'DIRECTEUR_ENM', gender: 'FEMALE' }],
          }),
      ],
      ['delete', (document: AppelACandidaturesDocument) => document.delete(ADMIN)],
    ] as const)('refuses %s until the signed version is removed', (_gesture, gesture) => {
      expect(() => gesture(signed())).toThrow(SignedDocumentLocked);
    });
  });
});

describe('documentStatusOf', () => {
  it.each([
    { attachments: [{ type: 'TEMPLATE_ANNEX' }], expected: 'DRAFT', pdfId: null, status: 'UNPUBLISHED' },
    { attachments: [{ type: 'SIGNED_DOCUMENT' }], expected: 'SIGNED', pdfId: null, status: 'UNPUBLISHED' },
    { attachments: [{ type: 'TEMPLATE_ANNEX' }], expected: 'VALIDATED', pdfId: 'pdf', status: 'UNPUBLISHED' },
    {
      attachments: [{ type: 'OTHER' }, { type: 'SIGNED_DOCUMENT' }],
      expected: 'SIGNED',
      pdfId: 'pdf',
      status: 'UNPUBLISHED',
    },
    { attachments: [{ type: 'SIGNED_DOCUMENT' }], expected: 'PUBLISHED', pdfId: 'pdf', status: 'PUBLISHED' },
  ] as const)(
    'is $expected for an appel $status with the pdf $pdfId and $attachments',
    ({ attachments, expected, pdfId, status }) => {
      expect(documentStatusOf({ signedVersionOutdated: false, status }, { pdfId }, attachments)).toBe(
        expected,
      );
    },
  );

  it.each([
    { expected: 'DRAFT', pdfId: null },
    { expected: 'VALIDATED', pdfId: 'pdf' },
  ] as const)(
    'is $expected for a published appel signed again with the pdf $pdfId',
    ({ expected, pdfId }) => {
      expect(
        documentStatusOf({ signedVersionOutdated: true, status: 'PUBLISHED' }, { pdfId }, [
          { type: 'SIGNED_DOCUMENT' },
        ]),
      ).toBe(expected);
    },
  );

  it.each([
    { attachments: [], expected: null, signedVersionOutdated: false, status: 'UNPUBLISHED' },
    { attachments: [{ type: 'OTHER' }], expected: null, signedVersionOutdated: false, status: 'UNPUBLISHED' },
    {
      attachments: [{ type: 'SIGNED_DOCUMENT' }],
      expected: 'SIGNED',
      signedVersionOutdated: false,
      status: 'UNPUBLISHED',
    },
    {
      attachments: [{ type: 'SIGNED_DOCUMENT' }],
      expected: 'PUBLISHED',
      signedVersionOutdated: true,
      status: 'PUBLISHED',
    },
  ] as const)(
    'is $expected for an appel $status without a generated document with $attachments outdated $signedVersionOutdated',
    ({ attachments, expected, signedVersionOutdated, status }) => {
      expect(documentStatusOf({ signedVersionOutdated, status }, null, attachments)).toBe(expected);
    },
  );
});

describe('documentTraceOf', () => {
  const GENERATED = { action: 'DOCUMENT_GENERATED', at: '1' } as const;
  const UPDATED = { action: 'DOCUMENT_UPDATED', at: '2' } as const;
  const VALIDATED = { action: 'DOCUMENT_VALIDATED', at: '3' } as const;

  it('reads the generation and the latest update and validation of the document', () => {
    const changed = { action: 'DOCUMENT_UPDATED', at: '4' } as const;

    expect(documentTraceOf([changed, VALIDATED, UPDATED, GENERATED])).toEqual({
      generated: GENERATED,
      updated: changed,
      validated: VALIDATED,
    });
  });

  it('starts again with a document generated after a deletion', () => {
    const again = { action: 'DOCUMENT_GENERATED', at: '5' } as const;

    expect(documentTraceOf([again, { action: 'DOCUMENT_DELETED', at: '4' }, VALIDATED, GENERATED])).toEqual({
      generated: again,
      updated: null,
      validated: null,
    });
  });
});

describe('documentStatusSinceOf', () => {
  type Change = {
    action: AppelACandidaturesAction;
    at: string;
    fields: { field: AppelACandidaturesField; fieldChange: AppelACandidaturesFieldChange }[];
  };
  const signature = (at: string, fieldChange: AppelACandidaturesFieldChange): Change => ({
    action: 'UPDATED',
    at,
    fields: [{ field: 'DOCUMENT_SIGNED', fieldChange }],
  });
  const GENERATED: Change = { action: 'DOCUMENT_GENERATED', at: '1', fields: [] };
  const VALIDATED: Change = { action: 'DOCUMENT_VALIDATED', at: '2', fields: [] };
  const BACK_TO_DRAFT: Change = { action: 'DOCUMENT_UPDATED', at: '3', fields: [] };
  const UPDATED: Change = { action: 'DOCUMENT_UPDATED', at: '4', fields: [] };
  const PUBLISHED: Change = { action: 'PUBLISHED', at: '5', fields: [] };
  const SIGNED = signature('6', 'ADDED');
  const REPLACED = signature('7', 'CHANGED');
  const ANNEX_ADDED: Change = {
    action: 'UPDATED',
    at: '8',
    fields: [{ field: 'ATTACHMENT', fieldChange: 'ADDED' }],
  };
  const SIGNATURE_REMOVED = signature('9', 'REMOVED');
  const SIGNED_AGAIN: Change = { action: 'DOCUMENT_UPDATED', at: '10', fields: [] };
  const UPDATED_AGAIN: Change = { action: 'DOCUMENT_UPDATED', at: '11', fields: [] };
  const PUBLICATION_POSTPONED: Change = {
    action: 'UPDATED',
    at: '12',
    fields: [{ field: 'PUBLISHED_ON', fieldChange: 'CHANGED' }],
  };
  const DELETED: Change = { action: 'DOCUMENT_DELETED', at: '13', fields: [] };

  it.each([
    ['a draft never validated', 'DRAFT', [UPDATED, GENERATED], GENERATED],
    [
      'a draft sent back after its validation',
      'DRAFT',
      [UPDATED, BACK_TO_DRAFT, VALIDATED, GENERATED],
      BACK_TO_DRAFT,
    ],
    [
      'a draft by its update rather than its generation once its signed version is removed',
      'DRAFT',
      [SIGNATURE_REMOVED, SIGNED, UPDATED, VALIDATED, GENERATED],
      UPDATED,
    ],
    [
      'a draft by its generation once the signed version deposited on it is removed',
      'DRAFT',
      [SIGNATURE_REMOVED, REPLACED, SIGNED, UPDATED, GENERATED],
      GENERATED,
    ],
    [
      'a draft a published appel signs again without a validation',
      'DRAFT',
      [UPDATED, BACK_TO_DRAFT, PUBLISHED, SIGNED, GENERATED],
      BACK_TO_DRAFT,
    ],
    [
      'a draft by its update since the signed version deposited without a validation',
      'DRAFT',
      [UPDATED_AGAIN, REPLACED, SIGNED_AGAIN, PUBLISHED, SIGNED, VALIDATED, GENERATED],
      UPDATED_AGAIN,
    ],
    [
      'a draft by its update rather than a change of the appel it does not print',
      'DRAFT',
      [UPDATED_AGAIN, PUBLICATION_POSTPONED, PUBLISHED, SIGNED, VALIDATED, GENERATED],
      UPDATED_AGAIN,
    ],
    [
      'a draft generated again after a deletion',
      'DRAFT',
      [GENERATED, DELETED, UPDATED, GENERATED],
      GENERATED,
    ],
    ['a validated document', 'VALIDATED', [VALIDATED, GENERATED], VALIDATED],
    ['a published document', 'PUBLISHED', [PUBLISHED, VALIDATED, GENERATED], PUBLISHED],
    ['a signed document', 'SIGNED', [SIGNED, VALIDATED, GENERATED], SIGNED],
    ['a signed document by its replaced version', 'SIGNED', [REPLACED, SIGNED, GENERATED], REPLACED],
    ['a signed document by its signature rather than a later annex', 'SIGNED', [ANNEX_ADDED, SIGNED], SIGNED],
  ] as const)('dates %s', (_document, status, changes, expected) => {
    expect(documentStatusSinceOf(status, changes)).toBe(expected);
  });
});

describe('appelACandidaturesDocumentSummaryOf', () => {
  it.each([
    {
      expected: "Document de l'appel en brouillon depuis le 03/12/2026",
      id: 'DRAFT',
      since: new DateOnly(2026, 12, 3),
    },
    { expected: "Document de l'appel en brouillon", id: 'DRAFT', since: null },
    {
      expected: "Document de l'appel validé par le SG le 03/12/2026",
      id: 'VALIDATED',
      since: new DateOnly(2026, 12, 3),
    },
    { expected: "Document de l'appel validé par le SG", id: 'VALIDATED', since: null },
    { expected: "Document de l'appel signé le 03/12/2026", id: 'SIGNED', since: new DateOnly(2026, 12, 3) },
    { expected: "Document de l'appel signé", id: 'SIGNED', since: null },
    {
      expected: "Document de l'appel publié le 03/12/2026",
      id: 'PUBLISHED',
      since: new DateOnly(2026, 12, 3),
    },
  ] as const)('names the document $id for the list', ({ expected, id, since }) => {
    expect(appelACandidaturesDocumentSummaryOf(id, since)).toBe(expected);
  });
});
