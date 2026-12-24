import type { DateOnly } from '../../../utils/date-only';
import { frenchDate } from '../../../utils/french-date';
import { fullname } from '../../../utils/user.util';
import { adminUserRoleLabel } from '../../shared/admin-user-role.enum';
import type { GenderEnum } from '../../shared/gender.enum';
import {
  isSecretaireGeneralOrAdjoint,
  type UserFonctionAuCsmEnum,
} from '../../shared/user-fonction-au-csm.enum';

import {
  type CallForApplicationsAction,
  type CallForApplicationsChangedField,
  type CallForApplicationsField,
  type CallForApplicationsFieldChange,
  type CallForApplicationsStatus,
  type CallForApplicationsType,
  changesPrinted,
  outdatesSignedVersion,
  DeadlineBeforePublication,
  DocumentDatesRequired,
  ensureDistinctPrecisions,
  ensureStaysOnline,
  type PrecisionChange,
  type PositionPrecision,
  precisionChangesOf,
  PrecisionRequired,
  printedFieldsOf,
  publicationOf,
  PublishedCallLocked,
  SignedDocumentLocked,
  canChange,
  valueChangeOf,
} from './call-for-applications';
import { type CallForApplicationsAttachmentType, signsDocument } from './call-for-applications-attachments';
import { expiredBeforePublication } from './call-for-applications-period';
import { type Recipient, recipientsChanged, recipientsOf } from './call-for-applications-recipients';
import {
  type KnownProfiledPost,
  type KnownProfiledPosts,
  type TargetPosition,
  profiledPostsFoundByPrecision,
  withKnownProfiledPosts,
} from './target-position';

export const CALL_FOR_APPLICATIONS_DOCUMENT_STATUSES = ['DRAFT', 'VALIDATED', 'SIGNED', 'PUBLISHED'] as const;
export type CallForApplicationsDocumentStatus = (typeof CALL_FOR_APPLICATIONS_DOCUMENT_STATUSES)[number];

/**
 * signed once the version signed by the president is attached (even before the SG validated it or without any document
 * generated) then published with its call: only the status of the call is stored. A published call that changed what
 * its signed version prints has its generated document signed again while the former version stays online. Without a
 * generated document the outdated version stays its document until the next one replaces it
 */
export function documentStatusOf(
  call: { signedVersionOutdated: boolean; status: CallForApplicationsStatus },
  document: { pdfId: string | null },
  attachments: readonly { type: CallForApplicationsAttachmentType }[],
): CallForApplicationsDocumentStatus;
export function documentStatusOf(
  call: { signedVersionOutdated: boolean; status: CallForApplicationsStatus },
  document: { pdfId: string | null } | null,
  attachments: readonly { type: CallForApplicationsAttachmentType }[],
): CallForApplicationsDocumentStatus | null;
export function documentStatusOf(
  call: { signedVersionOutdated: boolean; status: CallForApplicationsStatus },
  document: { pdfId: string | null } | null,
  attachments: readonly { type: CallForApplicationsAttachmentType }[],
): CallForApplicationsDocumentStatus | null {
  if ((!call.signedVersionOutdated || !document) && attachments.some(({ type }) => signsDocument(type)))
    return call.status === 'PUBLISHED' ? 'PUBLISHED' : 'SIGNED';
  if (!document) return null;
  return document.pdfId ? 'VALIDATED' : 'DRAFT';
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

type JournaledChange = {
  action: CallForApplicationsAction;
  fields: readonly { field: CallForApplicationsField; fieldChange: CallForApplicationsFieldChange }[];
};

/** what a change did to the signed version (null when it left it) */
function signatureChangeOf(change: JournaledChange): CallForApplicationsFieldChange | null {
  return change.fields.find(({ field }) => field === 'DOCUMENT_SIGNED')?.fieldChange ?? null;
}

/**
 * replays the journal: a validation or a signed version ends a draft and the next update of what the document prints
 * opens it again. A signed version removed opens again the draft it ended (a publication always follows one)
 */
function draftSinceOf<Change extends JournaledChange>(changesLatestFirst: readonly Change[]): Change | null {
  let since: Change | null = null;
  // the draft the signed version ended and that its removal opens again (undefined while none is attached)
  let beforeSignature: Change | null | undefined;
  for (const change of changesLatestFirst.toReversed()) {
    const signature = signatureChangeOf(change);
    if (change.action === 'DOCUMENT_GENERATED') since = change;
    else if (change.action === 'DOCUMENT_UPDATED') since ??= change;
    else if (change.action === 'DOCUMENT_VALIDATED') since = null;
    else if (signature === 'REMOVED') {
      since = beforeSignature ?? null;
      beforeSignature = undefined;
    } else if (signature) {
      if (beforeSignature === undefined) beforeSignature = since;
      since = null;
    }
  }
  return since;
}

/** the change of the journal (latest first) from which the document holds its status */
export function documentStatusSinceOf<Change extends JournaledChange>(
  status: CallForApplicationsDocumentStatus,
  changesLatestFirst: readonly Change[],
): Change | null {
  switch (status) {
    case 'DRAFT':
      return draftSinceOf(changesLatestFirst);
    case 'PUBLISHED':
      return publicationOf(changesLatestFirst);
    case 'SIGNED':
      return changesLatestFirst.find((change) => signatureChangeOf(change) !== null) ?? null;
    case 'VALIDATED':
      return documentTraceOf(changesLatestFirst).validated;
  }
}

export type DocumentActor = { fonctionAuCsm: UserFonctionAuCsmEnum | null; id: string; isAdmin: boolean };

type Call = {
  deadline: DateOnly | null;
  id: string;
  publishedOn: DateOnly | null;
  /** the version signed by the president is attached: it stands for a document even when none was generated */
  signed: boolean;
  status: CallForApplicationsStatus;
  targetPositions: readonly TargetPosition[];
  type: CallForApplicationsType;
};

type Document = {
  date: DateOnly;
  html: string | null;
  recipients: readonly Recipient[];
  signatory: UserFonctionAuCsmEnum;
  status: CallForApplicationsDocumentStatus;
};
type DocumentState = Pick<Document, 'status'> | null;

export function canGenerateDocument(
  call: Pick<Call, 'deadline' | 'status'>,
  document: DocumentState,
  today: DateOnly,
): boolean {
  return document === null && call.status === 'UNPUBLISHED' && !expiredBeforePublication(call, today);
}

/**
 * the signed version is removed first: it would no longer match the text. Once its call is published only an
 * administrator edits it: a change has it signed again
 */
export function canEditDocument(
  call: Pick<Call, 'status'>,
  document: DocumentState,
  actor: Pick<DocumentActor, 'isAdmin'>,
): boolean {
  return !!document && document.status !== 'SIGNED' && canChange({ status: call.status }, actor);
}

/**
 * an outdated document stays validatable, as a notice whose ordres du jour changed: its banner tells the SG, who may
 * validate the text as it was rewritten or update it first
 */
export function canValidateDocument(document: DocumentState, actor: Omit<DocumentActor, 'id'>): boolean {
  return document?.status === 'DRAFT' && (actor.isAdmin || isSecretaireGeneralOrAdjoint(actor.fonctionAuCsm));
}

/** the website of the CSM lists its signed version: a change has it signed again */
export function documentEditNeedsConfirmation(document: DocumentState): boolean {
  return document?.status === 'PUBLISHED';
}

/** the website of the CSM keeps a document for a published call */
export function canDeleteDocument(call: Pick<Call, 'status'>, document: DocumentState): boolean {
  return call.status === 'UNPUBLISHED' && document?.status === 'DRAFT';
}

export const CALL_FOR_APPLICATIONS_SIGNATORIES = ['PRESIDENT_SIEGE', 'PRESIDENT_SUPPLEANT_SIEGE'] as const;
export type CallForApplicationsSignatory = (typeof CALL_FOR_APPLICATIONS_SIGNATORIES)[number];

/** only a call of the Cour de cassation may be signed by the président suppléant */
export function signatoriesOf(type: CallForApplicationsType): readonly CallForApplicationsSignatory[] {
  return type === 'CCASS' ? CALL_FOR_APPLICATIONS_SIGNATORIES : [];
}

/** a fonction au CSM without a holder is still offered so that the screen never picks the other one silently */
export function signatoryChoicesOf(
  type: CallForApplicationsType,
  holders: readonly {
    firstName: string;
    fonctionAuCsm: UserFonctionAuCsmEnum | null;
    gender: GenderEnum;
    lastName: string;
  }[],
): { id: CallForApplicationsSignatory; label: string }[] {
  return signatoriesOf(type).map((id) => {
    const holder = holders.find(({ fonctionAuCsm }) => fonctionAuCsm === id);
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
  chosen: UserFonctionAuCsmEnum,
): CallForApplicationsSignatory {
  return signatoriesOf(type).find((signatory) => signatory === chosen) ?? 'PRESIDENT_SIEGE';
}

export class DocumentAlreadyGenerated extends Error {}
export class CallAlreadySigned extends Error {}
export class DocumentChangedWhileValidated extends Error {}
export class DocumentLocked extends Error {}
/** the website of the CSM lists a published call with its document */
export class PublishedDocumentKept extends Error {}
export class DocumentValidationRefused extends Error {}
export class MissingDocument extends Error {}
export class PastCallDocument extends Error {}
export class SignatoryRefused extends Error {}

/** a null signatory is the president and a profiled post without a precision typed keeps its own */
type Metadata = {
  date: DateOnly;
  deadline: DateOnly | null;
  precisions: readonly PositionPrecision[];
  publishedOn: DateOnly | null;
  signatory: CallForApplicationsSignatory | null;
};
type DocumentDates = { date: DateOnly; deadline: DateOnly; publishedOn: DateOnly };
type DocumentMetadata = DocumentDates & {
  recipients: readonly Recipient[];
  signatory: CallForApplicationsSignatory;
  targetPositions: readonly TargetPosition[];
};

function validated(
  metadata: Omit<Metadata, 'precisions'>,
  type: CallForApplicationsType,
): Omit<DocumentMetadata, 'recipients' | 'targetPositions'> {
  const { deadline, publishedOn } = metadata;
  if (!deadline || !publishedOn) throw new DocumentDatesRequired();
  if (deadline.toDate() < publishedOn.toDate()) throw new DeadlineBeforePublication();
  const signatory = metadata.signatory ?? 'PRESIDENT_SIEGE';
  if (signatoryOf(type, signatory) !== signatory) throw new SignatoryRefused();

  return { date: metadata.date, deadline, publishedOn, signatory };
}

/** a precision typed replaces the one of the profiled post and names the known post it names */
function precisionsOf(
  call: Call,
  typed: readonly PositionPrecision[],
  knownProfiledPosts: readonly KnownProfiledPost[],
): TargetPosition[] {
  const lines = call.targetPositions.map((line) => {
    if (!line.profiled) return line;
    const value = (typed.find(({ id }) => id === line.id) ?? line).precision?.trim();
    if (!value) throw new PrecisionRequired();
    return { ...line, precision: value };
  });
  ensureDistinctPrecisions(lines);
  return withKnownProfiledPosts(lines, knownProfiledPosts);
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
    readonly foundProfiledPostIds: readonly string[],
    readonly id: string,
    readonly metadata: DocumentMetadata,
    readonly precisions: readonly PrecisionChange[],
  ) {}
}

export class CallForApplicationsDocumentUpdated {
  constructor(
    readonly authorId: string,
    /** its pdf no longer matches the call: the journal records an update of the document rather than of the call */
    readonly backToDraft: boolean,
    readonly fields: readonly CallForApplicationsChangedField[],
    readonly foundProfiledPostIds: readonly string[],
    /** null follows the call again and undefined keeps the text */
    readonly html: string | null | undefined,
    readonly id: string,
    readonly metadata: DocumentMetadata,
    readonly precisions: readonly PrecisionChange[],
    /** the signed version stays online until the next one replaces it */
    readonly signedVersionOutdated: boolean,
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
  generate(command: Metadata & KnownProfiledPosts & { actor: DocumentActor; today: DateOnly }): void {
    if (this.document) throw new DocumentAlreadyGenerated();
    if (this.call.status === 'PUBLISHED') throw new PublishedCallLocked();
    if (this.call.signed) throw new CallAlreadySigned();
    const metadata = {
      ...validated(command, this.call.type),
      recipients: this.proposedRecipients,
      targetPositions: precisionsOf(this.call, command.precisions, command.knownProfiledPosts),
    };
    // the deadline confirmed rather than the one saved
    if (!canGenerateDocument({ ...this.call, deadline: metadata.deadline }, this.document, command.today))
      throw new PastCallDocument();

    const precisions = precisionChangesOf(this.call.targetPositions, metadata.targetPositions);
    this.#messages.push(
      new CallForApplicationsDocumentGenerated(
        command.actor.id,
        [...this.callDateFields(metadata), ...(precisions.length > 0 ? [PRECISION_CHANGED] : [])],
        profiledPostsFoundByPrecision(this.call.targetPositions, metadata.targetPositions),
        this.call.id,
        metadata,
        precisions,
      ),
    );
  }

  /** a change of what the document prints replaces a rewritten text with a generated one as on a notice */
  update(command: Metadata & KnownProfiledPosts & { actor: DocumentActor; today: DateOnly }): void {
    const document = this.editable(command.actor);
    const metadata = {
      ...validated(command, this.call.type),
      recipients: document.recipients,
      targetPositions: precisionsOf(this.call, command.precisions, command.knownProfiledPosts),
    };
    ensureStaysOnline(this.call, metadata.publishedOn, command.today);
    const signatoryChanged = signatoryOf(this.call.type, document.signatory) !== metadata.signatory;
    const precisions = precisionChangesOf(this.call.targetPositions, metadata.targetPositions);
    const fields = [
      ...dateFields([['DOCUMENT_DATE', document.date, metadata.date]]),
      ...(signatoryChanged ? [SIGNATORY_CHANGED] : []),
      ...this.callDateFields(metadata),
      ...(precisions.length > 0 ? [PRECISION_CHANGED] : []),
    ];
    const printedChanged = changesPrinted(this.call.type, fields);
    if (fields.length > 0)
      this.record(
        command.actor,
        metadata,
        fields,
        document.html !== null && printedChanged ? null : undefined,
        precisions,
        [],
        profiledPostsFoundByPrecision(this.call.targetPositions, metadata.targetPositions),
      );
  }

  editText(command: { actor: DocumentActor; html: string | null }): void {
    const document = this.editable(command.actor);
    if (command.html === document.html) return;

    this.record(command.actor, this.metadataOf(document), [], command.html, []);
  }

  /** a change of what the template prints replaces a rewritten text with a generated one */
  changeRecipients(command: { actor: DocumentActor; recipients: readonly Recipient[] }): void {
    const document = this.editable(command.actor);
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
    if (!this.document) throw new MissingDocument();
    if (!canValidateDocument(this.document, actor)) throw new DocumentValidationRefused();
  }

  validate(command: { actor: DocumentActor; pdfId: string }): void {
    this.ensureValidatable(command.actor);
    this.#messages.push(
      new CallForApplicationsDocumentValidated(command.actor.id, this.call.id, command.pdfId),
    );
  }

  delete(actor: DocumentActor): void {
    if (this.call.status === 'PUBLISHED') throw new PublishedDocumentKept();
    const document = this.editable(actor);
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
    foundProfiledPostIds: readonly string[] = [],
  ) {
    const text = html === undefined ? [] : [TEXT_CHANGED];
    const printed = html !== undefined || changesPrinted(this.call.type, fields);
    this.#messages.push(
      new CallForApplicationsDocumentUpdated(
        actor.id,
        printed,
        [...fields, ...text],
        foundProfiledPostIds,
        html,
        this.call.id,
        metadata,
        precisions,
        outdatesSignedVersion(printed, this.document),
        changedRecipients,
      ),
    );
  }

  private editable(actor: DocumentActor): Document {
    if (!this.document) throw new MissingDocument();
    if (this.document.status === 'SIGNED') throw new SignedDocumentLocked();
    if (!canEditDocument(this.call, this.document, actor)) throw new PublishedCallLocked();

    return this.document;
  }

  private metadataOf(document: Document): DocumentMetadata {
    const { deadline, publishedOn, targetPositions, type } = this.call;
    const signatory = signatoryOf(type, document.signatory);
    return {
      ...validated({ date: document.date, deadline, publishedOn, signatory }, type),
      recipients: document.recipients,
      targetPositions,
    };
  }

  private callDateFields(metadata: DocumentDates): CallForApplicationsChangedField[] {
    return dateFields([
      ['PUBLISHED_ON', this.call.publishedOn, metadata.publishedOn],
      ['DEADLINE', this.call.deadline, metadata.deadline],
    ]);
  }
}
