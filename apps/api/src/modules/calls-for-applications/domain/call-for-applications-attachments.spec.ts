import { type CallForApplicationsStatus, PublishedCallLocked } from './call-for-applications';
import {
  AttachmentNotFound,
  AttachmentNotPdf,
  attachmentTypesOffered,
  CallForApplicationsAttachmentRemoved,
  CallForApplicationsAttachmentRenamed,
  CallForApplicationsAttachments,
  CallForApplicationsAttachmentsAdded,
  CallForApplicationsSignedDocumentReplaced,
  canRemove,
  journaledFieldOf,
  PublishedSignedDocumentKept,
  SignedDocumentChanged,
  SignedDocumentRefused,
} from './call-for-applications-attachments';
import type { CallForApplicationsDocumentStatus } from './call-for-applications-document';

const AGENT = { id: 'agent', isAdmin: false };
const ADMIN = { id: 'admin', isAdmin: true };
const PDF = 'application/pdf';

function filesOf(...ids: string[]) {
  return ids.map((id) => ({ id, mimeType: PDF }));
}

function attachmentsOf(
  documentStatus: CallForApplicationsDocumentStatus | null,
  attachments: { fileId: string; type: 'OTHER' | 'SIGNED_DOCUMENT' }[] = [],
  status: CallForApplicationsStatus = 'UNPUBLISHED',
) {
  return CallForApplicationsAttachments.from({ attachments, callId: 'call', documentStatus, status });
}

describe('attachmentTypesOffered', () => {
  it.each(['DRAFT', 'VALIDATED', 'SIGNED'] as const)(
    'offers the signed document to a document %s',
    (documentStatus) => {
      expect(attachmentTypesOffered(documentStatus)).toEqual(['SIGNED_DOCUMENT', 'TEMPLATE_ANNEX', 'OTHER']);
    },
  );

  it('offers only the annexes and the other files to a call without document', () => {
    expect(attachmentTypesOffered(null)).toEqual(['TEMPLATE_ANNEX', 'OTHER']);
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
    const attachments = attachmentsOf(null);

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

  it.each(['DRAFT', 'VALIDATED'] as const)(
    'adds the version the president signed of a document %s',
    (status) => {
      const attachments = attachmentsOf(status);

      attachments.add({
        actor: AGENT,
        files: filesOf('signed'),
        replacedFileId: null,
        type: 'SIGNED_DOCUMENT',
      });

      expect(attachments.messages).toEqual([
        new CallForApplicationsAttachmentsAdded('agent', 'call', ['signed'], 'SIGNED_DOCUMENT'),
      ]);
    },
  );

  it('replaces the version the president signed with a new one', () => {
    const attachments = attachmentsOf('SIGNED', [{ fileId: 'signed', type: 'SIGNED_DOCUMENT' }]);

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
        attachmentsOf('SIGNED', [...attached]).add({
          actor: AGENT,
          files: filesOf('new'),
          replacedFileId,
          type: 'SIGNED_DOCUMENT',
        }),
      ).toThrow(SignedDocumentChanged);
    },
  );

  it.each([
    ['a call without document', null, filesOf('signed')],
    ['no file', 'VALIDATED', []],
    ['two files at once', 'VALIDATED', filesOf('signed', 'other')],
  ] as const)('refuses a signed document for %s', (_case, documentStatus, files) => {
    expect(() =>
      attachmentsOf(documentStatus).add({
        actor: AGENT,
        files,
        replacedFileId: null,
        type: 'SIGNED_DOCUMENT',
      }),
    ).toThrow(SignedDocumentRefused);
  });

  it.each(['SIGNED_DOCUMENT', 'TEMPLATE_ANNEX'] as const)('refuses a %s that is not a pdf', (type) => {
    const files = [{ id: 'file', mimeType: 'application/msword' }];

    expect(() => attachmentsOf('VALIDATED').add({ actor: AGENT, files, replacedFileId: null, type })).toThrow(
      AttachmentNotPdf,
    );
  });

  it('takes another attachment in any format', () => {
    const attachments = attachmentsOf(null);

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
    const attachments = attachmentsOf('SIGNED', [{ fileId: 'signed', type: 'SIGNED_DOCUMENT' }]);

    attachments.remove({ actor: AGENT, fileId: 'signed', signed: true });

    expect(attachments.messages).toEqual([
      new CallForApplicationsAttachmentRemoved('agent', 'call', 'signed', 'SIGNED_DOCUMENT'),
    ]);
  });

  it.each([
    { fileId: 'signed', route: 'the attachments', signed: false },
    { fileId: 'annex', route: 'the signed document', signed: true },
  ])('leaves the $fileId file out of reach of the route of $route', ({ fileId, signed }) => {
    const attachments = attachmentsOf('SIGNED', [
      { fileId: 'signed', type: 'SIGNED_DOCUMENT' },
      { fileId: 'annex', type: 'OTHER' },
    ]);

    expect(() => attachments.remove({ actor: AGENT, fileId, signed })).toThrow(AttachmentNotFound);
  });

  it('refuses to remove a file the call does not have', () => {
    const attachments = attachmentsOf(null, [{ fileId: 'file-1', type: 'OTHER' }]);

    expect(() => attachments.remove({ actor: AGENT, fileId: 'file-2', signed: false })).toThrow(
      AttachmentNotFound,
    );
  });

  it('renames an attachment of the call', () => {
    const attachments = attachmentsOf('SIGNED', [{ fileId: 'signed', type: 'SIGNED_DOCUMENT' }]);

    attachments.rename({ actor: AGENT, fileId: 'signed', name: 'AàC signé' });

    expect(attachments.messages).toEqual([
      new CallForApplicationsAttachmentRenamed('agent', 'call', 'signed', 'AàC signé'),
    ]);
  });

  it('refuses to rename a file the call does not have', () => {
    const attachments = attachmentsOf(null, [{ fileId: 'file-1', type: 'OTHER' }]);

    expect(() => attachments.rename({ actor: AGENT, fileId: 'file-2', name: 'Annexe' })).toThrow(
      AttachmentNotFound,
    );
  });

  describe('once the call is published', () => {
    const published = () => attachmentsOf(null, [{ fileId: 'file-1', type: 'OTHER' }], 'PUBLISHED');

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
      const attachments = attachmentsOf(
        'SIGNED',
        [{ fileId: 'signed', type: 'SIGNED_DOCUMENT' }],
        'PUBLISHED',
      );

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
