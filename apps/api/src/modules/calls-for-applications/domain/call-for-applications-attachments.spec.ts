import { DateOnly } from '../../../utils/date-only';

import {
  type CallForApplicationsStatus,
  type DocumentMetadata,
  PUBLICATION_DEADLINE_PASSED,
  PublishedCallLocked,
} from './call-for-applications';
import {
  additionRefusalOf,
  AttachmentNotFound,
  AttachmentNotPdf,
  CallForApplicationsAttachmentRemoved,
  CallForApplicationsAttachmentRenamed,
  CallForApplicationsAttachments,
  CallForApplicationsAttachmentsAdded,
  CallForApplicationsSignedDocumentReplaced,
  canRemove,
  journaledFieldOf,
  PublishedSignedDocumentKept,
  SignedDocumentChanged,
  SignatureUnavailable,
  SignedDocumentRefused,
} from './call-for-applications-attachments';

const AGENT = { id: 'agent', isAdmin: false };
const ADMIN = { id: 'admin', isAdmin: true };
const PDF = 'application/pdf';

function filesOf(...ids: string[]) {
  return ids.map((id) => ({ id, mimeType: PDF }));
}

const TODAY = new DateOnly(2026, 12, 22);

/** a call with the dates and the precisions its document prints */
const READY: DocumentMetadata = {
  deadline: new DateOnly(2027, 1, 15),
  publishedOn: new DateOnly(2026, 12, 7),
  targetPositions: [{ precision: 'Chambre sociale', profiled: true }],
};

function attachmentsOf(
  attachments: { fileId: string; type: 'OTHER' | 'SIGNED_DOCUMENT' }[] = [],
  status: CallForApplicationsStatus = 'UNPUBLISHED',
  metadata: DocumentMetadata = READY,
) {
  return CallForApplicationsAttachments.from({ attachments, callId: 'call', metadata, status, today: TODAY });
}

describe('additionRefusalOf', () => {
  it.each([
    [
      'without dates',
      { ...READY, deadline: null },
      "Renseignez la date de publication et la date limite avant d'ajouter la version signée",
    ],
    [
      'with a profiled post without precision',
      { ...READY, targetPositions: [{ precision: null, profiled: true }] },
      "Renseignez la précision de chaque poste profilé avant d'ajouter la version signée",
    ],
    ['with all its document prints', READY, null],
  ])('tells why a call %s cannot take its signed version yet', (_, call, refusal) => {
    expect(
      additionRefusalOf({ ...call, signed: false, status: 'UNPUBLISHED' }, 'SIGNED_DOCUMENT', TODAY),
    ).toBe(refusal);
  });

  it.each([
    ['on its deadline', READY.deadline, null],
    [
      'the day after its deadline',
      new DateOnly(2027, 1, 14),
      "La date limite est dépassée. Changez-la avant d'ajouter la version signée et de publier l'appel",
    ],
  ])('tells whether an unpublished call takes its signed version %s', (_, deadline, refusal) => {
    const call = { ...READY, deadline, signed: false, status: 'UNPUBLISHED' } as const;

    expect(additionRefusalOf(call, 'SIGNED_DOCUMENT', new DateOnly(2027, 1, 15))).toBe(refusal);
  });

  it('tells to remove the signed version of an unpublished call past its deadline before changing its deadline', () => {
    const call = { ...READY, signed: true, status: 'UNPUBLISHED' } as const;

    expect(additionRefusalOf(call, 'SIGNED_DOCUMENT', new DateOnly(2027, 1, 16))).toBe(
      "La date limite est dépassée. Retirez la version signée puis changez la date limite pour publier l'appel",
    );
  });

  it('takes a new signed version of a published call past its deadline', () => {
    const call = { ...READY, signed: true, status: 'PUBLISHED' } as const;

    expect(additionRefusalOf(call, 'SIGNED_DOCUMENT', new DateOnly(2027, 1, 16))).toBeNull();
  });

  it('takes an annex of a call without dates', () => {
    expect(
      additionRefusalOf(
        { ...READY, publishedOn: null, signed: false, status: 'UNPUBLISHED' },
        'TEMPLATE_ANNEX',
        TODAY,
      ),
    ).toBeNull();
  });

  it('takes an annex of a call past its deadline', () => {
    expect(
      additionRefusalOf(
        { ...READY, signed: false, status: 'UNPUBLISHED' },
        'TEMPLATE_ANNEX',
        new DateOnly(2027, 1, 16),
      ),
    ).toBeNull();
  });
});

describe('journaledFieldOf', () => {
  it.each([
    ['SIGNED_DOCUMENT', 'DOCUMENT_SIGNED'],
    ['TEMPLATE_ANNEX', 'ATTACHMENT'],
    ['OTHER', 'ATTACHMENT'],
  ] as const)('journals %s as %s', (type, field) => {
    expect(journaledFieldOf(type)).toBe(field);
  });
});

describe('CallForApplicationsAttachments', () => {
  it('adds annexes whatever the document', () => {
    const attachments = attachmentsOf();

    attachments.add({
      actor: AGENT,
      files: filesOf('file-1', 'file-2'),
      replacedFileId: null,
      type: 'TEMPLATE_ANNEX',
    });

    expect(attachments.messages).toEqual([
      new CallForApplicationsAttachmentsAdded('agent', 'call', ['file-1', 'file-2'], 'TEMPLATE_ANNEX'),
    ]);
  });

  it('adds the version the president signed whether or not a document was generated', () => {
    const attachments = attachmentsOf();

    attachments.add({
      actor: AGENT,
      files: filesOf('signed'),
      replacedFileId: null,
      type: 'SIGNED_DOCUMENT',
    });

    expect(attachments.messages).toEqual([
      new CallForApplicationsAttachmentsAdded('agent', 'call', ['signed'], 'SIGNED_DOCUMENT'),
    ]);
  });

  it('refuses the version the president signed until the call has what it prints', () => {
    const attachments = attachmentsOf([], 'UNPUBLISHED', { ...READY, publishedOn: null });

    expect(() =>
      attachments.add({
        actor: AGENT,
        files: filesOf('signed'),
        replacedFileId: null,
        type: 'SIGNED_DOCUMENT',
      }),
    ).toThrow(SignatureUnavailable);
  });

  it('refuses the version the president signed once the deadline of an unpublished call is over', () => {
    const attachments = attachmentsOf([], 'UNPUBLISHED', { ...READY, deadline: new DateOnly(2026, 12, 21) });

    expect(() =>
      attachments.add({
        actor: AGENT,
        files: filesOf('signed'),
        replacedFileId: null,
        type: 'SIGNED_DOCUMENT',
      }),
    ).toThrow(SignatureUnavailable);
  });

  it('tells to remove the signed version of an unpublished call past its deadline rather than replace it', () => {
    const attachments = attachmentsOf([{ fileId: 'signed', type: 'SIGNED_DOCUMENT' }], 'UNPUBLISHED', {
      ...READY,
      deadline: new DateOnly(2026, 12, 21),
    });

    expect(() =>
      attachments.add({
        actor: AGENT,
        files: filesOf('signed-again'),
        replacedFileId: 'signed',
        type: 'SIGNED_DOCUMENT',
      }),
    ).toThrow(new SignatureUnavailable(PUBLICATION_DEADLINE_PASSED));
  });

  it('replaces the version the president signed with a new one', () => {
    const attachments = attachmentsOf([{ fileId: 'signed', type: 'SIGNED_DOCUMENT' }]);

    attachments.add({
      actor: AGENT,
      files: filesOf('signed-again'),
      replacedFileId: 'signed',
      type: 'SIGNED_DOCUMENT',
    });

    expect(attachments.messages).toEqual([
      new CallForApplicationsSignedDocumentReplaced('agent', 'call', 'signed-again', 'signed'),
    ]);
  });

  it.each([
    ['a version attached meanwhile', [{ fileId: 'signed', type: 'SIGNED_DOCUMENT' }], null],
    ['a version removed meanwhile', [], 'signed'],
    [
      'another version than the one replaced',
      [{ fileId: 'signed-again', type: 'SIGNED_DOCUMENT' }],
      'signed',
    ],
  ] as const)(
    'refuses to replace the signed version without knowing %s',
    (_case, attached, replacedFileId) => {
      expect(() =>
        attachmentsOf([...attached]).add({
          actor: AGENT,
          files: filesOf('new'),
          replacedFileId,
          type: 'SIGNED_DOCUMENT',
        }),
      ).toThrow(SignedDocumentChanged);
    },
  );

  it.each([
    ['no file', []],
    ['two files at once', filesOf('signed', 'other')],
  ] as const)('refuses a signed document for %s', (_case, files) => {
    expect(() =>
      attachmentsOf().add({
        actor: AGENT,
        files,
        replacedFileId: null,
        type: 'SIGNED_DOCUMENT',
      }),
    ).toThrow(SignedDocumentRefused);
  });

  it.each(['SIGNED_DOCUMENT', 'TEMPLATE_ANNEX'] as const)('refuses a %s that is not a pdf', (type) => {
    const files = [{ id: 'file', mimeType: 'application/msword' }];

    expect(() => attachmentsOf().add({ actor: AGENT, files, replacedFileId: null, type })).toThrow(
      AttachmentNotPdf,
    );
  });

  it('takes another attachment in any format', () => {
    const attachments = attachmentsOf();

    attachments.add({
      actor: AGENT,
      files: [{ id: 'annex', mimeType: 'application/msword' }],
      replacedFileId: null,
      type: 'OTHER',
    });

    expect(attachments.messages).toEqual([
      new CallForApplicationsAttachmentsAdded('agent', 'call', ['annex'], 'OTHER'),
    ]);
  });

  it('removes an attachment of the call with its type', () => {
    const attachments = attachmentsOf([{ fileId: 'signed', type: 'SIGNED_DOCUMENT' }]);

    attachments.remove({ actor: AGENT, fileId: 'signed', signed: true });

    expect(attachments.messages).toEqual([
      new CallForApplicationsAttachmentRemoved('agent', 'call', 'signed', 'SIGNED_DOCUMENT'),
    ]);
  });

  it.each([
    { fileId: 'signed', route: 'the attachments', signed: false },
    { fileId: 'annex', route: 'the signed document', signed: true },
  ])('leaves the $fileId file out of reach of the route of $route', ({ fileId, signed }) => {
    const attachments = attachmentsOf([
      { fileId: 'signed', type: 'SIGNED_DOCUMENT' },
      { fileId: 'annex', type: 'OTHER' },
    ]);

    expect(() => attachments.remove({ actor: AGENT, fileId, signed })).toThrow(AttachmentNotFound);
  });

  it('refuses to remove a file the call does not have', () => {
    const attachments = attachmentsOf([{ fileId: 'file-1', type: 'OTHER' }]);

    expect(() => attachments.remove({ actor: AGENT, fileId: 'file-2', signed: false })).toThrow(
      AttachmentNotFound,
    );
  });

  it('renames an attachment of the call', () => {
    const attachments = attachmentsOf([{ fileId: 'signed', type: 'SIGNED_DOCUMENT' }]);

    attachments.rename({ actor: AGENT, fileId: 'signed', name: 'AàC signé' });

    expect(attachments.messages).toEqual([
      new CallForApplicationsAttachmentRenamed('agent', 'call', 'signed', 'AàC signé'),
    ]);
  });

  it('refuses to rename a file the call does not have', () => {
    const attachments = attachmentsOf([{ fileId: 'file-1', type: 'OTHER' }]);

    expect(() => attachments.rename({ actor: AGENT, fileId: 'file-2', name: 'Annexe' })).toThrow(
      AttachmentNotFound,
    );
  });

  describe('once the call is published', () => {
    const published = () => attachmentsOf([{ fileId: 'file-1', type: 'OTHER' }], 'PUBLISHED');

    it('refuses an agent', () => {
      expect(() =>
        published().add({ actor: AGENT, files: filesOf('file-2'), replacedFileId: null, type: 'OTHER' }),
      ).toThrow(PublishedCallLocked);
      expect(() => published().remove({ actor: AGENT, fileId: 'file-1', signed: false })).toThrow(
        PublishedCallLocked,
      );
      expect(() => published().rename({ actor: AGENT, fileId: 'file-1', name: 'Annexe' })).toThrow(
        PublishedCallLocked,
      );
    });

    it('lets an administrator add and rename and remove', () => {
      const attachments = published();

      attachments.add({ actor: ADMIN, files: filesOf('file-2'), replacedFileId: null, type: 'OTHER' });
      attachments.rename({ actor: ADMIN, fileId: 'file-1', name: 'Annexe' });
      attachments.remove({ actor: ADMIN, fileId: 'file-1', signed: false });

      expect(attachments.messages).toEqual([
        new CallForApplicationsAttachmentsAdded('admin', 'call', ['file-2'], 'OTHER'),
        new CallForApplicationsAttachmentRenamed('admin', 'call', 'file-1', 'Annexe'),
        new CallForApplicationsAttachmentRemoved('admin', 'call', 'file-1', 'OTHER'),
      ]);
    });

    it('keeps its signed version from an administrator, who may still replace it', () => {
      const attachments = attachmentsOf([{ fileId: 'signed', type: 'SIGNED_DOCUMENT' }], 'PUBLISHED');

      expect(() => attachments.remove({ actor: ADMIN, fileId: 'signed', signed: true })).toThrow(
        PublishedSignedDocumentKept,
      );
      attachments.add({
        actor: ADMIN,
        files: filesOf('new'),
        replacedFileId: 'signed',
        type: 'SIGNED_DOCUMENT',
      });
      expect(attachments.messages).toEqual([
        new CallForApplicationsSignedDocumentReplaced('admin', 'call', 'new', 'signed'),
      ]);
    });
  });
});

describe('canRemove', () => {
  it.each([
    ['UNPUBLISHED', AGENT, 'SIGNED_DOCUMENT', true],
    ['PUBLISHED', AGENT, 'OTHER', false],
    ['PUBLISHED', ADMIN, 'TEMPLATE_ANNEX', true],
    ['PUBLISHED', ADMIN, 'SIGNED_DOCUMENT', false],
  ] as const)('on a call %s, lets %o remove a %s: %s', (status, actor, type, expected) => {
    expect(canRemove({ status }, actor, type)).toBe(expected);
  });
});
