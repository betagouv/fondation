import type { DateOnly } from '../../../utils/date-only';
import { frenchDate } from '../../../utils/french-date';
import type { UserDutyEnum } from '../../shared/user-duty.enum';

import {
  type CallForApplicationsAction,
  type CallForApplicationsChangedField,
  type CallForApplicationsField,
  type CallForApplicationsStatus,
  type CallForApplicationsType,
  DeadlineBeforePublication,
  DocumentDatesRequired,
  printedFieldsOf,
  PublishedCallLocked,
  valueChangeOf,
} from './call-for-applications';
import { periodOf } from './call-for-applications-period';

export const CALL_FOR_APPLICATIONS_DOCUMENT_STATUSES = ['DRAFT', 'VALIDATED'] as const;
export type CallForApplicationsDocumentStatus = (typeof CALL_FOR_APPLICATIONS_DOCUMENT_STATUSES)[number];

/** a document is validated once its pdf is rendered */
export function documentStatusOf(pdfId: string | null): CallForApplicationsDocumentStatus {
  return pdfId ? 'VALIDATED' : 'DRAFT';
}

const STATUS_LABELS: Record<CallForApplicationsDocumentStatus, string> = {
  DRAFT: 'Brouillon',
  VALIDATED: 'Validé SG',
};

export function callForApplicationsDocumentStatusOf(id: CallForApplicationsDocumentStatus) {
  return { id, label: STATUS_LABELS[id] };
}

export function callForApplicationsDocumentSummaryOf(
  id: CallForApplicationsDocumentStatus,
  validatedOn: DateOnly | null,
): string {
  if (id === 'DRAFT') return 'Document en brouillon';
  return validatedOn
    ? `Document validé par le SG le ${frenchDate(validatedOn)}`
    : 'Document validé par le SG';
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

/** the SG and the SGA hold the duty of secretary and the agents that of officer */
export type DocumentActor = { duty: UserDutyEnum | null; id: string; isAdmin: boolean };

type Call = {
  deadline: DateOnly | null;
  id: string;
  publishedOn: DateOnly | null;
  status: CallForApplicationsStatus;
  type: CallForApplicationsType;
};

type Document = { date: DateOnly; html: string | null; status: CallForApplicationsDocumentStatus };
type DocumentState = Pick<Document, 'status'> | null;

export function canGenerateDocument(call: Call, document: DocumentState, today: DateOnly): boolean {
  return document === null && call.status === 'UNPUBLISHED' && periodOf(call, today) === 'ONGOING';
}

export function canEditDocument(call: Pick<Call, 'status'>, document: DocumentState): boolean {
  return document !== null && call.status === 'UNPUBLISHED';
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

export class DocumentAlreadyGenerated extends Error {}
export class DocumentChangedWhileValidated extends Error {}
export class DocumentLocked extends Error {}
export class DocumentValidationRefused extends Error {}
export class MissingDocument extends Error {}
export class PastCallDocument extends Error {}

type Metadata = { date: DateOnly; deadline: DateOnly | null; publishedOn: DateOnly | null };
type DocumentDates = { date: DateOnly; deadline: DateOnly; publishedOn: DateOnly };

function validated(metadata: Metadata): DocumentDates {
  const { deadline, publishedOn } = metadata;
  if (!deadline || !publishedOn) throw new DocumentDatesRequired();
  if (deadline.toDate() < publishedOn.toDate()) throw new DeadlineBeforePublication();

  return { date: metadata.date, deadline, publishedOn };
}

const NO_TYPE = { typeAfter: null, typeBefore: null };

const DATE_FIELDS = {
  date: 'DOCUMENT_DATE',
  deadline: 'DEADLINE',
  publishedOn: 'PUBLISHED_ON',
} as const satisfies Record<keyof DocumentDates, CallForApplicationsField>;

/** the dates the template of each type prints, which a text rewritten by hand gives way to */
export function printedDatesOf(type: CallForApplicationsType): readonly (keyof DocumentDates)[] {
  return (Object.keys(DATE_FIELDS) as (keyof DocumentDates)[]).filter((date) =>
    printedFieldsOf(type).includes(DATE_FIELDS[date]),
  );
}

const TEXT_CHANGED: CallForApplicationsChangedField = {
  ...NO_TYPE,
  change: 'CHANGED',
  dateAfter: null,
  dateBefore: null,
  field: 'DOCUMENT_TEXT',
};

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
    readonly metadata: DocumentDates,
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
    readonly metadata: DocumentDates,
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
  ) {}

  get messages(): readonly CallForApplicationsDocumentEvent[] {
    return this.#messages;
  }

  static from(props: { call: Call; document: Document | null }): CallForApplicationsDocument {
    return new CallForApplicationsDocument(props.call, props.document);
  }

  /** the dates of the call are confirmed at once */
  generate(command: Metadata & { actor: DocumentActor; today: DateOnly }): void {
    if (this.document) throw new DocumentAlreadyGenerated();
    if (this.call.status === 'PUBLISHED') throw new PublishedCallLocked();
    const metadata = validated(command);
    // the deadline confirmed rather than the one saved
    if (!canGenerateDocument({ ...this.call, deadline: metadata.deadline }, this.document, command.today))
      throw new PastCallDocument();

    this.#messages.push(
      new CallForApplicationsDocumentGenerated(
        command.actor.id,
        this.callDateFields(metadata),
        this.call.id,
        metadata,
      ),
    );
  }

  /** a printed date generates a rewritten text again as on a notice */
  update(command: Metadata & { actor: DocumentActor }): void {
    const document = this.editable();
    const metadata = validated(command);
    const fields = [
      ...dateFields([['DOCUMENT_DATE', document.date, metadata.date]]),
      ...this.callDateFields(metadata),
    ];
    const printedChanged = fields.some(({ field }) => printedFieldsOf(this.call.type).includes(field));
    if (fields.length > 0)
      this.record(
        command.actor,
        metadata,
        fields,
        document.html !== null && printedChanged ? null : undefined,
      );
  }

  editText(command: { actor: DocumentActor; html: string | null }): void {
    const document = this.editable();
    if (command.html === document.html) return;

    const { deadline, publishedOn } = this.call;
    this.record(command.actor, validated({ date: document.date, deadline, publishedOn }), [], command.html);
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
    metadata: DocumentDates,
    fields: readonly CallForApplicationsChangedField[],
    html: string | null | undefined,
  ) {
    const text = html === undefined ? [] : [TEXT_CHANGED];
    this.#messages.push(
      new CallForApplicationsDocumentUpdated(actor.id, [...fields, ...text], html, this.call.id, metadata),
    );
  }

  private editable(): Document {
    if (!this.document) throw new MissingDocument();
    if (!canEditDocument(this.call, this.document)) throw new PublishedCallLocked();

    return this.document;
  }

  private callDateFields(metadata: DocumentDates): CallForApplicationsChangedField[] {
    return dateFields([
      ['PUBLISHED_ON', this.call.publishedOn, metadata.publishedOn],
      ['DEADLINE', this.call.deadline, metadata.deadline],
    ]);
  }
}
