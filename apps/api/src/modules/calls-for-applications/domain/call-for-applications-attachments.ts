import type { DateOnly } from '../../../utils/date-only';

import {
  type CallForApplicationsField,
  type CallForApplicationsStatus,
  canChange,
  type DocumentMetadata,
  documentMetadataMissing,
  PUBLICATION_DEADLINE_PASSED,
  PublishedCallLocked,
} from './call-for-applications';
import { expiredBeforePublication } from './call-for-applications-period';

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

const SIGNATURE_REFUSALS = {
  DATES: "Renseignez la date de publication et la date limite avant d'ajouter la version signée",
  PAST_DEADLINE:
    "La date limite est dépassée. Changez-la avant d'ajouter la version signée et de publier l'appel",
  PRECISION: "Renseignez la précision de chaque poste profilé avant d'ajouter la version signée",
  // the deadline stays locked while a signed version prints it
  REPLACEMENT_PAST_DEADLINE: PUBLICATION_DEADLINE_PASSED,
} as const;

/**
 * the version signed by the president prints the dates and the precisions of its call as a generated document does. An
 * unpublished call past its deadline can no longer generate its document: it cannot be signed either
 */
export function additionRefusalOf(
  call: DocumentMetadata & { signed: boolean; status: CallForApplicationsStatus },
  type: CallForApplicationsAttachmentType,
  today: DateOnly,
): string | null {
  if (!signsDocument(type)) return null;
  const missing = documentMetadataMissing(call);
  if (missing) return SIGNATURE_REFUSALS[missing];
  if (!expiredBeforePublication(call, today)) return null;
  return call.signed ? SIGNATURE_REFUSALS.REPLACEMENT_PAST_DEADLINE : SIGNATURE_REFUSALS.PAST_DEADLINE;
}

/** the signed document has its own line in the history: the status of the document depends on it */
export function journaledFieldOf(type: CallForApplicationsAttachmentType): CallForApplicationsField {
  return signsDocument(type) ? 'DOCUMENT_SIGNED' : 'ATTACHMENT';
}

export class AttachmentNotFound extends Error {}
export class SignedDocumentRefused extends Error {}
export class SignatureUnavailable extends Error {
  constructor(readonly refusal: string) {
    super();
  }
}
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
    private readonly metadata: DocumentMetadata,
    private readonly status: CallForApplicationsStatus,
    private readonly attachments: readonly Attachment[],
    private readonly today: DateOnly,
  ) {}

  get messages(): readonly CallForApplicationsAttachmentsEvent[] {
    return this.#messages;
  }

  static from(props: {
    attachments: readonly Attachment[];
    callId: string;
    metadata: DocumentMetadata;
    status: CallForApplicationsStatus;
    today: DateOnly;
  }): CallForApplicationsAttachments {
    return new CallForApplicationsAttachments(
      props.callId,
      props.metadata,
      props.status,
      props.attachments,
      props.today,
    );
  }

  add(command: {
    actor: Actor;
    files: readonly { id: string; mimeType: string }[];
    replacedFileId: string | null;
    type: CallForApplicationsAttachmentType;
  }): void {
    if (!canChange({ status: this.status }, command.actor)) throw new PublishedCallLocked();
    const signed = this.attachments.find(({ type }) => signsDocument(type));
    const refusal = additionRefusalOf(
      { ...this.metadata, signed: !!signed, status: this.status },
      command.type,
      this.today,
    );
    if (refusal) throw new SignatureUnavailable(refusal);
    if (!takesSeveralFiles(command.type) && command.files.length !== 1) throw new SignedDocumentRefused();
    if (takesOnlyPdf(command.type) && command.files.some(({ mimeType }) => mimeType !== 'application/pdf'))
      throw new AttachmentNotPdf(command.type);

    const [file] = command.files;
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
   * removing the signed version brings the document back to the status it had, or leaves the call without any when none
   * was generated
   *
   * @param command.signed whether the signed version is removed: it is never removed as an attachment, nor an attachment as it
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
