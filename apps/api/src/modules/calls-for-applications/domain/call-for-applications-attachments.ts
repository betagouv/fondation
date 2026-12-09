import {
  type CallForApplicationsField,
  type CallForApplicationsStatus,
  canChange,
  PublishedCallLocked,
} from './call-for-applications';
import type { CallForApplicationsDocumentStatus } from './call-for-applications-document';

export const CALL_FOR_APPLICATIONS_ATTACHMENT_TYPES = ['SIGNED_DOCUMENT', 'TEMPLATE_ANNEX', 'OTHER'] as const;
export type CallForApplicationsAttachmentType = (typeof CALL_FOR_APPLICATIONS_ATTACHMENT_TYPES)[number];

const TYPE_LABELS: Record<CallForApplicationsAttachmentType, string> = {
  OTHER: 'Autre',
  SIGNED_DOCUMENT: 'Appel à candidatures validé Pdt',
  TEMPLATE_ANNEX: 'Annexe trame AàC',
};

export function callForApplicationsAttachmentTypeOf(id: CallForApplicationsAttachmentType) {
  return { id, label: TYPE_LABELS[id] };
}

/** the president signs a single document */
export function takesSeveralFiles(type: CallForApplicationsAttachmentType): boolean {
  return type !== 'SIGNED_DOCUMENT';
}

/** the signed version and the annexes are published on the website of the CSM, to every magistrat: as pdf only */
export function takesOnlyPdf(type: CallForApplicationsAttachmentType): boolean {
  return type !== 'OTHER';
}

/** the president signs the document of the call: a new signed version replaces the previous one */
export function attachmentTypesOffered(
  documentStatus: CallForApplicationsDocumentStatus | null,
): CallForApplicationsAttachmentType[] {
  return CALL_FOR_APPLICATIONS_ATTACHMENT_TYPES.filter(
    (type) => type !== 'SIGNED_DOCUMENT' || documentStatus !== null,
  );
}

/**
 * the website of the CSM publishes the signed version of a published call: from then on a new one replaces it, none
 * removes it
 */
export function canRemove(
  call: { status: CallForApplicationsStatus },
  actor: { isAdmin: boolean },
  type: CallForApplicationsAttachmentType,
): boolean {
  return canChange(call, actor) && (type !== 'SIGNED_DOCUMENT' || call.status === 'UNPUBLISHED');
}

export function signsDocument(type: CallForApplicationsAttachmentType): boolean {
  return type === 'SIGNED_DOCUMENT';
}

/** the signed document has its own line in the history: the status of the document depends on it */
export function journaledFieldOf(type: CallForApplicationsAttachmentType): CallForApplicationsField {
  return signsDocument(type) ? 'DOCUMENT_SIGNED' : 'ATTACHMENT';
}

export class AttachmentNotFound extends Error {}
export class SignedDocumentRefused extends Error {}
export class AttachmentNotPdf extends Error {
  constructor(readonly type: CallForApplicationsAttachmentType) {
    super();
  }
}
export class SignedDocumentChanged extends Error {}
export class PublishedSignedDocumentKept extends Error {}

export class CallForApplicationsAttachmentsAdded {
  constructor(
    readonly authorId: string,
    readonly callId: string,
    readonly fileIds: readonly string[],
    readonly type: CallForApplicationsAttachmentType,
  ) {}
}

export class CallForApplicationsAttachmentRemoved {
  constructor(
    readonly authorId: string,
    readonly callId: string,
    readonly fileId: string,
    readonly type: CallForApplicationsAttachmentType,
  ) {}
}

export class CallForApplicationsSignedDocumentReplaced {
  constructor(
    readonly authorId: string,
    readonly callId: string,
    readonly fileId: string,
    readonly previousFileId: string,
  ) {}
}

/** no type: a new name leaves the status of the document unchanged and the history says "une pièce jointe" */
export class CallForApplicationsAttachmentRenamed {
  constructor(
    readonly authorId: string,
    readonly callId: string,
    readonly fileId: string,
    readonly name: string,
  ) {}
}

export type CallForApplicationsAttachmentsEvent =
  | CallForApplicationsAttachmentRemoved
  | CallForApplicationsAttachmentRenamed
  | CallForApplicationsAttachmentsAdded
  | CallForApplicationsSignedDocumentReplaced;

type Attachment = { fileId: string; type: CallForApplicationsAttachmentType };

type Actor = { id: string; isAdmin: boolean };

export class CallForApplicationsAttachments {
  readonly #messages: CallForApplicationsAttachmentsEvent[] = [];

  private constructor(
    private readonly callId: string,
    private readonly status: CallForApplicationsStatus,
    private readonly documentStatus: CallForApplicationsDocumentStatus | null,
    private readonly attachments: readonly Attachment[],
  ) {}

  get messages(): readonly CallForApplicationsAttachmentsEvent[] {
    return this.#messages;
  }

  static from(props: {
    attachments: readonly Attachment[];
    callId: string;
    documentStatus: CallForApplicationsDocumentStatus | null;
    status: CallForApplicationsStatus;
  }): CallForApplicationsAttachments {
    return new CallForApplicationsAttachments(
      props.callId,
      props.status,
      props.documentStatus,
      props.attachments,
    );
  }

  add(command: {
    actor: Actor;
    files: readonly { id: string; mimeType: string }[];
    replacedFileId: string | null;
    type: CallForApplicationsAttachmentType;
  }): void {
    if (!canChange({ status: this.status }, command.actor)) throw new PublishedCallLocked();
    const offered = attachmentTypesOffered(this.documentStatus).includes(command.type);
    if (!offered || (!takesSeveralFiles(command.type) && command.files.length !== 1))
      throw new SignedDocumentRefused();
    if (takesOnlyPdf(command.type) && command.files.some(({ mimeType }) => mimeType !== 'application/pdf'))
      throw new AttachmentNotPdf(command.type);

    const [file] = command.files;
    const signed = this.attachments.find(({ type }) => signsDocument(type));
    // another signed version attached meanwhile would be replaced without the user knowing it
    if (signsDocument(command.type) && (signed?.fileId ?? null) !== command.replacedFileId)
      throw new SignedDocumentChanged();
    this.#messages.push(
      signsDocument(command.type) && signed && file
        ? new CallForApplicationsSignedDocumentReplaced(command.actor.id, this.callId, file.id, signed.fileId)
        : new CallForApplicationsAttachmentsAdded(
            command.actor.id,
            this.callId,
            command.files.map(({ id }) => id),
            command.type,
          ),
    );
  }

  /**
   * removing the signed document brings the document back to the status it had: the action log tells its own route
   * apart
   *
   * @param command.signed whether the route removes the signed document: it finds no other file
   */
  remove(command: { actor: Actor; fileId: string; signed: boolean }): void {
    const attachment = this.#attachmentToChange(command);
    if (signsDocument(attachment.type) !== command.signed) throw new AttachmentNotFound();
    if (!canRemove({ status: this.status }, command.actor, attachment.type))
      throw new PublishedSignedDocumentKept();
    this.#messages.push(
      new CallForApplicationsAttachmentRemoved(
        command.actor.id,
        this.callId,
        attachment.fileId,
        attachment.type,
      ),
    );
  }

  rename(command: { actor: Actor; fileId: string; name: string }): void {
    const attachment = this.#attachmentToChange(command);
    this.#messages.push(
      new CallForApplicationsAttachmentRenamed(
        command.actor.id,
        this.callId,
        attachment.fileId,
        command.name,
      ),
    );
  }

  #attachmentToChange(command: { actor: Actor; fileId: string }): Attachment {
    if (!canChange({ status: this.status }, command.actor)) throw new PublishedCallLocked();
    const attachment = this.attachments.find(({ fileId }) => fileId === command.fileId);
    if (!attachment) throw new AttachmentNotFound();
    return attachment;
  }
}
