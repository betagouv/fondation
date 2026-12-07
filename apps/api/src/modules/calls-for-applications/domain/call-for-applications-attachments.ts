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

/** the president signs once the document the SG validated */
export function attachmentTypesOffered(
  documentStatus: CallForApplicationsDocumentStatus | null,
): CallForApplicationsAttachmentType[] {
  return CALL_FOR_APPLICATIONS_ATTACHMENT_TYPES.filter(
    (type) => type !== 'SIGNED_DOCUMENT' || documentStatus === 'VALIDATED',
  );
}

/** the signed document has its own line in the history: the status of the document depends on it */
export function journaledFieldOf(type: CallForApplicationsAttachmentType): CallForApplicationsField {
  return type === 'SIGNED_DOCUMENT' ? 'DOCUMENT_SIGNED' : 'ATTACHMENT';
}

export class AttachmentNotFound extends Error {}
export class SignedDocumentRefused extends Error {}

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
  | CallForApplicationsAttachmentsAdded;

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

  add(command: { actor: Actor; fileIds: readonly string[]; type: CallForApplicationsAttachmentType }): void {
    if (!canChange({ status: this.status }, command.actor)) throw new PublishedCallLocked();
    const offered = attachmentTypesOffered(this.documentStatus).includes(command.type);
    if (!offered || (!takesSeveralFiles(command.type) && command.fileIds.length !== 1))
      throw new SignedDocumentRefused();

    this.#messages.push(
      new CallForApplicationsAttachmentsAdded(command.actor.id, this.callId, command.fileIds, command.type),
    );
  }

  /** removing the signed document brings the document back to validated by the SG */
  remove(command: { actor: Actor; fileId: string }): void {
    const attachment = this.#attachmentToChange(command);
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
