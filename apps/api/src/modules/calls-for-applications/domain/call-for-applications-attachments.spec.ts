import { type CallForApplicationsStatus, PublishedCallLocked } from './call-for-applications';
import {
  AttachmentNotFound,
  attachmentTypesOffered,
  CallForApplicationsAttachmentRemoved,
  CallForApplicationsAttachmentRenamed,
  CallForApplicationsAttachments,
  CallForApplicationsAttachmentsAdded,
  journaledFieldOf,
  SignedDocumentRefused,
} from './call-for-applications-attachments';
import type { CallForApplicationsDocumentStatus } from './call-for-applications-document';

const AGENT = { id: 'agent', isAdmin: false };
const ADMIN = { id: 'admin', isAdmin: true };

function attachmentsOf(
  documentStatus: CallForApplicationsDocumentStatus | null,
  attachments: { fileId: string; type: 'OTHER' | 'SIGNED_DOCUMENT' }[] = [],
  status: CallForApplicationsStatus = 'UNPUBLISHED',
) {
  return CallForApplicationsAttachments.from({ attachments, callId: 'call', documentStatus, status });
}

describe('attachmentTypesOffered', () => {
  it('offers the signed document once the SG validated the document', () => {
    expect(attachmentTypesOffered('VALIDATED')).toEqual(['SIGNED_DOCUMENT', 'TEMPLATE_ANNEX', 'OTHER']);
  });

  it.each([null, 'DRAFT', 'SIGNED'] as const)(
    'offers only the annexes and the other files to a document %s',
    (documentStatus) => {
      expect(attachmentTypesOffered(documentStatus)).toEqual(['TEMPLATE_ANNEX', 'OTHER']);
    },
  );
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

    attachments.add({ actor: AGENT, fileIds: ['file-1', 'file-2'], type: 'TEMPLATE_ANNEX' });

    expect(attachments.messages).toEqual([
      new CallForApplicationsAttachmentsAdded('agent', 'call', ['file-1', 'file-2'], 'TEMPLATE_ANNEX'),
    ]);
  });

  it('adds the version the president signed of a validated document', () => {
    const attachments = attachmentsOf('VALIDATED');

    attachments.add({ actor: AGENT, fileIds: ['signed'], type: 'SIGNED_DOCUMENT' });

    expect(attachments.messages).toEqual([
      new CallForApplicationsAttachmentsAdded('agent', 'call', ['signed'], 'SIGNED_DOCUMENT'),
    ]);
  });

  it.each([
    ['a draft', 'DRAFT', ['signed']],
    ['an already signed document', 'SIGNED', ['signed']],
    ['no file', 'VALIDATED', []],
    ['two files at once', 'VALIDATED', ['signed', 'other']],
  ] as const)('refuses a signed document for %s', (_case, documentStatus, fileIds) => {
    expect(() =>
      attachmentsOf(documentStatus).add({ actor: AGENT, fileIds, type: 'SIGNED_DOCUMENT' }),
    ).toThrow(SignedDocumentRefused);
  });

  it('removes an attachment of the call with its type', () => {
    const attachments = attachmentsOf('SIGNED', [{ fileId: 'signed', type: 'SIGNED_DOCUMENT' }]);

    attachments.remove({ actor: AGENT, fileId: 'signed' });

    expect(attachments.messages).toEqual([
      new CallForApplicationsAttachmentRemoved('agent', 'call', 'signed', 'SIGNED_DOCUMENT'),
    ]);
  });

  it('refuses to remove a file the call does not have', () => {
    const attachments = attachmentsOf(null, [{ fileId: 'file-1', type: 'OTHER' }]);

    expect(() => attachments.remove({ actor: AGENT, fileId: 'file-2' })).toThrow(AttachmentNotFound);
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
      expect(() => published().add({ actor: AGENT, fileIds: ['file-2'], type: 'OTHER' })).toThrow(
        PublishedCallLocked,
      );
      expect(() => published().remove({ actor: AGENT, fileId: 'file-1' })).toThrow(PublishedCallLocked);
      expect(() => published().rename({ actor: AGENT, fileId: 'file-1', name: 'Annexe' })).toThrow(
        PublishedCallLocked,
      );
    });

    it('lets an administrator add and rename and remove', () => {
      const attachments = published();

      attachments.add({ actor: ADMIN, fileIds: ['file-2'], type: 'OTHER' });
      attachments.rename({ actor: ADMIN, fileId: 'file-1', name: 'Annexe' });
      attachments.remove({ actor: ADMIN, fileId: 'file-1' });

      expect(attachments.messages).toEqual([
        new CallForApplicationsAttachmentsAdded('admin', 'call', ['file-2'], 'OTHER'),
        new CallForApplicationsAttachmentRenamed('admin', 'call', 'file-1', 'Annexe'),
        new CallForApplicationsAttachmentRemoved('admin', 'call', 'file-1', 'OTHER'),
      ]);
    });
  });
});
