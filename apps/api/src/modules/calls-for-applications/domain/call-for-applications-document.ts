import type { DateOnly } from '../../../utils/date-only';
import { frenchDate } from '../../../utils/french-date';
import { fullname } from '../../../utils/user.util';
import { adminUserRoleLabel } from '../../shared/admin-user-role.enum';
import type { GenderEnum } from '../../shared/gender.enum';
import type { UserDutyEnum } from '../../shared/user-duty.enum';
import type { UserTitleEnum } from '../../shared/user-title.enum';

import {
  type CallForApplicationsAction,
  type CallForApplicationsChangedField,
  type CallForApplicationsField,
  type CallForApplicationsStatus,
  type CallForApplicationsType,
  DeadlineBeforePublication,
  DocumentDatesRequired,
  type PrecisionChange,
  precisionChangesOf,
  PrecisionRequired,
  type ProfiledPosition,
  printedFieldsOf,
  publicationOf,
  PublishedCallLocked,
  SignedDocumentLocked,
  valueChangeOf,
} from './call-for-applications';
import type { CallForApplicationsAttachmentType } from './call-for-applications-attachments';
import { periodOf } from './call-for-applications-period';
import { type Recipient, recipientsChanged, recipientsOf } from './call-for-applications-recipients';

export const CALL_FOR_APPLICATIONS_DOCUMENT_STATUSES = ['DRAFT', 'VALIDATED', 'SIGNED', 'PUBLISHED'] as const;
export type CallForApplicationsDocumentStatus = (typeof CALL_FOR_APPLICATIONS_DOCUMENT_STATUSES)[number];

/**
 * signed once the version signed by the president is attached (even before the SG validated it) then published with its
 * call: only the status of the call is stored
 */
export function documentStatusOf(
  callStatus: CallForApplicationsStatus,
  pdfId: string | null,
  attachments: readonly { type: CallForApplicationsAttachmentType }[],
): CallForApplicationsDocumentStatus {
  if (attachments.some(({ type }) => type === 'SIGNED_DOCUMENT'))
    return callStatus === 'PUBLISHED' ? 'PUBLISHED' : 'SIGNED';
  return pdfId ? 'VALIDATED' : 'DRAFT';
}

const STATUS_LABELS: Record<CallForApplicationsDocumentStatus, string> = {
  DRAFT: 'Brouillon',
  PUBLISHED: 'Publié',
  SIGNED: 'Validé Pdt',
  VALIDATED: 'Validé SG',
};

export function callForApplicationsDocumentStatusOf(id: CallForApplicationsDocumentStatus) {
  return { id, label: STATUS_LABELS[id] };
}

export function callForApplicationsDocumentSummaryOf(
  id: CallForApplicationsDocumentStatus,
  since: DateOnly | null,
): string {
  const summary = {
    DRAFT: {
      dated: "Document de l'appel en brouillon depuis le",
      undated: "Document de l'appel en brouillon",
    },
    PUBLISHED: { dated: "Document de l'appel publié le", undated: "Document de l'appel publié" },
    SIGNED: { dated: "Document de l'appel signé le", undated: "Document de l'appel signé" },
    VALIDATED: {
      dated: "Document de l'appel validé par le SG le",
      undated: "Document de l'appel validé par le SG",
    },
  }[id];
  return since ? `${summary.dated} ${frenchDate(since)}` : summary.undated;
}

export const DOCUMENT_ACTIONS = [
  'DOCUMENT_GENERATED',
  'DOCUMENT_UPDATED',
  'DOCUMENT_VALIDATED',
  'DOCUMENT_DELETED',
] as const satisfies readonly CallForApplicationsAction[];

/**
 * from the journal of the call, the latest first: the generation of the current document, its latest update and its
 * latest validation since, which stands only while the document is validated
 */
export function documentTraceOf<Change extends { action: CallForApplicationsAction }>(
  changesLatestFirst: readonly Change[],
): { generated: Change | null; updated: Change | null; validated: Change | null } {
  const generation = changesLatestFirst.findIndex(({ action }) => action === 'DOCUMENT_GENERATED');
  const sinceGeneration = changesLatestFirst.slice(0, generation + 1);
  const latest = (action: CallForApplicationsAction) =>
    sinceGeneration.find((change) => change.action === action) ?? null;
  return {
    generated: latest('DOCUMENT_GENERATED'),
    updated: latest('DOCUMENT_UPDATED'),
    validated: latest('DOCUMENT_VALIDATED'),
  };
}

/**
 * the change of the journal (latest first) from which the document holds its status: a validated document goes back
 * to draft with its first update since and a signed one dates from its latest signed version
 */
export function documentStatusSinceOf<
  Change extends {
    action: CallForApplicationsAction;
    fields: readonly { field: CallForApplicationsField }[];
  },
>(status: CallForApplicationsDocumentStatus, changesLatestFirst: readonly Change[]): Change | null {
  const { generated, validated } = documentTraceOf(changesLatestFirst);
  switch (status) {
    case 'DRAFT':
      return validated
        ? (changesLatestFirst
            .slice(0, changesLatestFirst.indexOf(validated))
            .findLast(({ action }) => action === 'DOCUMENT_UPDATED') ?? null)
        : generated;
    case 'PUBLISHED':
      return publicationOf(changesLatestFirst);
    case 'SIGNED':
      return (
        changesLatestFirst.find(({ fields }) => fields.some(({ field }) => field === 'DOCUMENT_SIGNED')) ??
        null
      );
    case 'VALIDATED':
      return validated;
  }
}

/** the SG and the SGA hold the duty of secretary and the agents that of officer */
export type DocumentActor = { duty: UserDutyEnum | null; id: string; isAdmin: boolean };

type Call = {
  deadline: DateOnly | null;
  id: string;
  profiledPositions: readonly ProfiledPosition[];
  publishedOn: DateOnly | null;
  status: CallForApplicationsStatus;
  type: CallForApplicationsType;
};

type Document = {
  date: DateOnly;
  html: string | null;
  recipients: readonly Recipient[];
  signatory: UserTitleEnum;
  status: CallForApplicationsDocumentStatus;
};
type DocumentState = Pick<Document, 'status'> | null;

export function canGenerateDocument(call: Call, document: DocumentState, today: DateOnly): boolean {
  return document === null && call.status === 'UNPUBLISHED' && periodOf(call, today) === 'ONGOING';
}

/** the signed version is removed first: it would no longer match the text */
export function canEditDocument(call: Pick<Call, 'status'>, document: DocumentState): boolean {
  return (document?.status === 'DRAFT' || document?.status === 'VALIDATED') && call.status === 'UNPUBLISHED';
}

/**
 * an outdated document stays validatable, as a notice whose agendas changed: its banner tells the SG, who may
 * validate the text as it was rewritten or update it first
 */
export function canValidateDocument(
  call: Pick<Call, 'status'>,
  document: DocumentState,
  actor: Omit<DocumentActor, 'id'>,
): boolean {
  return (
    canEditDocument(call, document) &&
    document?.status === 'DRAFT' &&
    (actor.isAdmin || actor.duty === 'SECRETARY')
  );
}

export function canDeleteDocument(call: Pick<Call, 'status'>, document: DocumentState): boolean {
  return canEditDocument(call, document) && document?.status === 'DRAFT';
}

export const CALL_FOR_APPLICATIONS_SIGNATORIES = ['PRESIDENT_SIEGE', 'DEPUTY_PRESIDENT_SIEGE'] as const;
export type CallForApplicationsSignatory = (typeof CALL_FOR_APPLICATIONS_SIGNATORIES)[number];

/** only a call of the Cour de cassation may be signed by the deputy of the president */
export function signatoriesOf(type: CallForApplicationsType): readonly CallForApplicationsSignatory[] {
  return type === 'CCASS' ? CALL_FOR_APPLICATIONS_SIGNATORIES : [];
}

/** a title without a holder is still offered so that the screen never picks the other one silently */
export function signatoryChoicesOf(
  type: CallForApplicationsType,
  holders: readonly {
    firstName: string;
    gender: GenderEnum;
    lastName: string;
    title: UserTitleEnum | null;
  }[],
): { id: CallForApplicationsSignatory; label: string }[] {
  return signatoriesOf(type).map((id) => {
    const holder = holders.find(({ title }) => title === id);
    return {
      id,
      label: holder
        ? `${adminUserRoleLabel(id, holder.gender)} : ${fullname(holder)}`
        : `${adminUserRoleLabel(id, undefined)} : aucun compte n'a ce titre`,
    };
  });
}

/** a call no longer of the Cour de cassation is signed by the president whatever was chosen before */
export function signatoryOf(
  type: CallForApplicationsType,
  chosen: UserTitleEnum,
): CallForApplicationsSignatory {
  return signatoriesOf(type).find((signatory) => signatory === chosen) ?? 'PRESIDENT_SIEGE';
}

export class DocumentAlreadyGenerated extends Error {}
export class DocumentChangedWhileValidated extends Error {}
export class DocumentLocked extends Error {}
export class DocumentValidationRefused extends Error {}
export class MissingDocument extends Error {}
export class PastCallDocument extends Error {}
export class SignatoryRefused extends Error {}

/** a null signatory is the president and a profiled position without a precision typed keeps its own */
type Metadata = {
  date: DateOnly;
  deadline: DateOnly | null;
  precisions: readonly ProfiledPosition[];
  publishedOn: DateOnly | null;
  signatory: CallForApplicationsSignatory | null;
};
type DocumentDates = { date: DateOnly; deadline: DateOnly; publishedOn: DateOnly };
type DocumentMetadata = DocumentDates & {
  profiledPositions: readonly ProfiledPosition[];
  recipients: readonly Recipient[];
  signatory: CallForApplicationsSignatory;
};

function validated(
  metadata: Omit<Metadata, 'precisions'>,
  type: CallForApplicationsType,
): Omit<DocumentMetadata, 'profiledPositions' | 'recipients'> {
  const { deadline, publishedOn } = metadata;
  if (!deadline || !publishedOn) throw new DocumentDatesRequired();
  if (deadline.toDate() < publishedOn.toDate()) throw new DeadlineBeforePublication();
  const signatory = metadata.signatory ?? 'PRESIDENT_SIEGE';
  if (signatoryOf(type, signatory) !== signatory) throw new SignatoryRefused();

  return { date: metadata.date, deadline, publishedOn, signatory };
}

/** a precision typed replaces the one of the call */
function precisionsOf(call: Call, typed: readonly ProfiledPosition[]): ProfiledPosition[] {
  return call.profiledPositions.map(({ position, precision }) => {
    const value = (typed.find((item) => item.position === position) ?? { precision }).precision?.trim();
    if (!value) throw new PrecisionRequired();
    return { position, precision: value };
  });
}

const NO_TYPE = { typeAfter: null, typeBefore: null };

const METADATA_FIELDS = {
  date: 'DOCUMENT_DATE',
  deadline: 'DEADLINE',
  precisions: 'POSITION_PRECISION',
  publishedOn: 'PUBLISHED_ON',
  recipients: 'DOCUMENT_RECIPIENTS',
  signatory: 'DOCUMENT_SIGNATORY',
} as const satisfies Record<string, CallForApplicationsField>;
export const DOCUMENT_METADATA = Object.keys(METADATA_FIELDS) as (keyof typeof METADATA_FIELDS)[];

/** the metadata the template of each type prints, which a text rewritten by hand gives way to */
export function printedMetadataOf(type: CallForApplicationsType): readonly (keyof typeof METADATA_FIELDS)[] {
  return DOCUMENT_METADATA.filter((metadata) => printedFieldsOf(type).includes(METADATA_FIELDS[metadata]));
}

const TEXT_CHANGED: CallForApplicationsChangedField = {
  ...NO_TYPE,
  change: 'CHANGED',
  dateAfter: null,
  dateBefore: null,
  field: 'DOCUMENT_TEXT',
};

const SIGNATORY_CHANGED: CallForApplicationsChangedField = { ...TEXT_CHANGED, field: 'DOCUMENT_SIGNATORY' };
const PRECISION_CHANGED: CallForApplicationsChangedField = { ...TEXT_CHANGED, field: 'POSITION_PRECISION' };
const RECIPIENTS_CHANGED: CallForApplicationsChangedField = { ...TEXT_CHANGED, field: 'DOCUMENT_RECIPIENTS' };

function dateFields(
  dates: readonly [CallForApplicationsField, DateOnly | null, DateOnly | null][],
): CallForApplicationsChangedField[] {
  return dates.flatMap(([field, dateBefore, dateAfter]) => {
    const change = valueChangeOf(dateBefore, dateAfter, (a, b) => a.equals(b));
    return change ? [{ ...NO_TYPE, change, dateAfter, dateBefore, field }] : [];
  });
}

export class CallForApplicationsDocumentGenerated {
  constructor(
    readonly authorId: string,
    readonly fields: readonly CallForApplicationsChangedField[],
    readonly id: string,
    readonly metadata: DocumentMetadata,
    readonly precisions: readonly PrecisionChange[],
  ) {}
}

/** a validated document edited goes back to draft */
export class CallForApplicationsDocumentUpdated {
  constructor(
    readonly authorId: string,
    readonly fields: readonly CallForApplicationsChangedField[],
    /** null follows the call again and undefined keeps the text */
    readonly html: string | null | undefined,
    readonly id: string,
    readonly metadata: DocumentMetadata,
    readonly precisions: readonly PrecisionChange[],
    /** only those changed so that another document keeps proposing its own */
    readonly changedRecipients: readonly Recipient[] = [],
  ) {}
}

export class CallForApplicationsDocumentValidated {
  constructor(
    readonly authorId: string,
    readonly id: string,
    readonly pdfId: string,
  ) {}
}

export class CallForApplicationsDocumentDeleted {
  constructor(
    readonly authorId: string,
    readonly id: string,
  ) {}
}

export type CallForApplicationsDocumentEvent =
  | CallForApplicationsDocumentDeleted
  | CallForApplicationsDocumentGenerated
  | CallForApplicationsDocumentUpdated
  | CallForApplicationsDocumentValidated;

export class CallForApplicationsDocument {
  readonly #messages: CallForApplicationsDocumentEvent[] = [];

  private constructor(
    private readonly call: Call,
    private readonly document: Document | null,
    /** the civilities changed last on a document */
    private readonly proposedRecipients: readonly Recipient[],
  ) {}

  get messages(): readonly CallForApplicationsDocumentEvent[] {
    return this.#messages;
  }

  static from(props: {
    call: Call;
    document: Document | null;
    proposedRecipients: readonly Recipient[];
  }): CallForApplicationsDocument {
    return new CallForApplicationsDocument(props.call, props.document, props.proposedRecipients);
  }

  /** the dates and the precisions of the call are confirmed at once */
  generate(command: Metadata & { actor: DocumentActor; today: DateOnly }): void {
    if (this.document) throw new DocumentAlreadyGenerated();
    if (this.call.status === 'PUBLISHED') throw new PublishedCallLocked();
    const metadata = {
      ...validated(command, this.call.type),
      profiledPositions: precisionsOf(this.call, command.precisions),
      recipients: this.proposedRecipients,
    };
    // the deadline confirmed rather than the one saved
    if (!canGenerateDocument({ ...this.call, deadline: metadata.deadline }, this.document, command.today))
      throw new PastCallDocument();

    const precisions = precisionChangesOf(this.call.profiledPositions, metadata.profiledPositions);
    this.#messages.push(
      new CallForApplicationsDocumentGenerated(
        command.actor.id,
        [...this.callDateFields(metadata), ...(precisions.length > 0 ? [PRECISION_CHANGED] : [])],
        this.call.id,
        metadata,
        precisions,
      ),
    );
  }

  /** a change of what the document prints replaces a rewritten text with a generated one as on a notice */
  update(command: Metadata & { actor: DocumentActor }): void {
    const document = this.editable();
    const metadata = {
      ...validated(command, this.call.type),
      profiledPositions: precisionsOf(this.call, command.precisions),
      recipients: document.recipients,
    };
    const signatoryChanged = signatoryOf(this.call.type, document.signatory) !== metadata.signatory;
    const precisions = precisionChangesOf(this.call.profiledPositions, metadata.profiledPositions);
    const fields = [
      ...dateFields([['DOCUMENT_DATE', document.date, metadata.date]]),
      ...(signatoryChanged ? [SIGNATORY_CHANGED] : []),
      ...this.callDateFields(metadata),
      ...(precisions.length > 0 ? [PRECISION_CHANGED] : []),
    ];
    const printedChanged = fields.some(({ field }) => printedFieldsOf(this.call.type).includes(field));
    if (fields.length > 0)
      this.record(
        command.actor,
        metadata,
        fields,
        document.html !== null && printedChanged ? null : undefined,
        precisions,
      );
  }

  editText(command: { actor: DocumentActor; html: string | null }): void {
    const document = this.editable();
    if (command.html === document.html) return;

    this.record(command.actor, this.metadataOf(document), [], command.html, []);
  }

  /** a change of what the template prints replaces a rewritten text with a generated one */
  changeRecipients(command: { actor: DocumentActor; recipients: readonly Recipient[] }): void {
    const document = this.editable();
    const recipients = recipientsOf(document.recipients, command.recipients);
    const changed = recipients.filter((recipient) => recipientsChanged(document.recipients, [recipient]));
    if (changed.length === 0) return;

    const printed = printedFieldsOf(this.call.type).includes('DOCUMENT_RECIPIENTS');
    this.record(
      command.actor,
      { ...this.metadataOf(document), recipients },
      [RECIPIENTS_CHANGED],
      document.html !== null && printed ? null : undefined,
      [],
      changed,
    );
  }

  /** checked before the pdf is rendered and again once it is */
  ensureValidatable(actor: DocumentActor): void {
    const document = this.editable();
    if (!canValidateDocument(this.call, document, actor)) throw new DocumentValidationRefused();
  }

  validate(command: { actor: DocumentActor; pdfId: string }): void {
    this.ensureValidatable(command.actor);
    this.#messages.push(
      new CallForApplicationsDocumentValidated(command.actor.id, this.call.id, command.pdfId),
    );
  }

  delete(actor: DocumentActor): void {
    const document = this.editable();
    if (!canDeleteDocument(this.call, document)) throw new DocumentLocked();

    this.#messages.push(new CallForApplicationsDocumentDeleted(actor.id, this.call.id));
  }

  /** undefined keeps the text and null generates it again */
  private record(
    actor: DocumentActor,
    metadata: DocumentMetadata,
    fields: readonly CallForApplicationsChangedField[],
    html: string | null | undefined,
    precisions: readonly PrecisionChange[],
    changedRecipients: readonly Recipient[] = [],
  ) {
    const text = html === undefined ? [] : [TEXT_CHANGED];
    this.#messages.push(
      new CallForApplicationsDocumentUpdated(
        actor.id,
        [...fields, ...text],
        html,
        this.call.id,
        metadata,
        precisions,
        changedRecipients,
      ),
    );
  }

  private editable(): Document {
    if (!this.document) throw new MissingDocument();
    if (this.document.status === 'SIGNED') throw new SignedDocumentLocked();
    if (!canEditDocument(this.call, this.document)) throw new PublishedCallLocked();

    return this.document;
  }

  private metadataOf(document: Document): DocumentMetadata {
    const { deadline, profiledPositions, publishedOn, type } = this.call;
    const signatory = signatoryOf(type, document.signatory);
    return {
      ...validated({ date: document.date, deadline, publishedOn, signatory }, type),
      profiledPositions,
      recipients: document.recipients,
    };
  }

  private callDateFields(metadata: DocumentDates): CallForApplicationsChangedField[] {
    return dateFields([
      ['PUBLISHED_ON', this.call.publishedOn, metadata.publishedOn],
      ['DEADLINE', this.call.deadline, metadata.deadline],
    ]);
  }
}
