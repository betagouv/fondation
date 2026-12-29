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
  type AppelACandidaturesAction,
  type AppelACandidaturesChangedField,
  type AppelACandidaturesField,
  type AppelACandidaturesFieldChange,
  type AppelACandidaturesStatus,
  type AppelACandidaturesType,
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
  PublishedAppelLocked,
  SignedDocumentLocked,
  canChange,
  valueChangeOf,
} from './appel-a-candidatures';
import { type AppelACandidaturesAttachmentType, signsDocument } from './appel-a-candidatures-attachments';
import { expiredBeforePublication } from './appel-a-candidatures-period';
import { type Recipient, recipientsChanged, recipientsOf } from './appel-a-candidatures-recipients';
import {
  type KnownProfiledPost,
  type KnownProfiledPosts,
  type TargetPosition,
  profiledPostsFoundByPrecision,
  withKnownProfiledPosts,
} from './target-position';

export const APPEL_A_CANDIDATURES_DOCUMENT_STATUSES = ['DRAFT', 'VALIDATED', 'SIGNED', 'PUBLISHED'] as const;
export type AppelACandidaturesDocumentStatus = (typeof APPEL_A_CANDIDATURES_DOCUMENT_STATUSES)[number];

/**
 * signed once the version signed by the president is attached (even before the SG validated it or without any document
 * generated) then published with its appel: only the status of the appel is stored. A published appel that changed what
 * its signed version prints has its generated document signed again while the former version stays online. Without a
 * generated document the outdated version stays its document until the next one replaces it
 */
export function documentStatusOf(
  appel: { signedVersionOutdated: boolean; status: AppelACandidaturesStatus },
  document: { pdfId: string | null },
  attachments: readonly { type: AppelACandidaturesAttachmentType }[],
): AppelACandidaturesDocumentStatus;
export function documentStatusOf(
  appel: { signedVersionOutdated: boolean; status: AppelACandidaturesStatus },
  document: { pdfId: string | null } | null,
  attachments: readonly { type: AppelACandidaturesAttachmentType }[],
): AppelACandidaturesDocumentStatus | null;
export function documentStatusOf(
  appel: { signedVersionOutdated: boolean; status: AppelACandidaturesStatus },
  document: { pdfId: string | null } | null,
  attachments: readonly { type: AppelACandidaturesAttachmentType }[],
): AppelACandidaturesDocumentStatus | null {
  if ((!appel.signedVersionOutdated || !document) && attachments.some(({ type }) => signsDocument(type)))
    return appel.status === 'PUBLISHED' ? 'PUBLISHED' : 'SIGNED';
  if (!document) return null;
  return document.pdfId ? 'VALIDATED' : 'DRAFT';
}

const STATUS_LABELS: Record<AppelACandidaturesDocumentStatus, string> = {
  DRAFT: 'Brouillon',
  PUBLISHED: 'Publié',
  SIGNED: 'Validé Pdt',
  VALIDATED: 'Validé SG',
};

export function appelACandidaturesDocumentStatusOf(id: AppelACandidaturesDocumentStatus) {
  return { id, label: STATUS_LABELS[id] };
}

export function appelACandidaturesDocumentSummaryOf(
  id: AppelACandidaturesDocumentStatus,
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
] as const satisfies readonly AppelACandidaturesAction[];

/**
 * from the journal of the appel, the latest first: the generation of the current document, its latest update and its
 * latest validation since, which stands only while the document is validated
 */
export function documentTraceOf<Change extends { action: AppelACandidaturesAction }>(
  changesLatestFirst: readonly Change[],
): { generated: Change | null; updated: Change | null; validated: Change | null } {
  const generation = changesLatestFirst.findIndex(({ action }) => action === 'DOCUMENT_GENERATED');
  const sinceGeneration = changesLatestFirst.slice(0, generation + 1);
  const latest = (action: AppelACandidaturesAction) =>
    sinceGeneration.find((change) => change.action === action) ?? null;
  return {
    generated: latest('DOCUMENT_GENERATED'),
    updated: latest('DOCUMENT_UPDATED'),
    validated: latest('DOCUMENT_VALIDATED'),
  };
}

type JournaledChange = {
  action: AppelACandidaturesAction;
  fields: readonly { field: AppelACandidaturesField; fieldChange: AppelACandidaturesFieldChange }[];
};

/** what a change did to the signed version (null when it left it) */
function signatureChangeOf(change: JournaledChange): AppelACandidaturesFieldChange | null {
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
  status: AppelACandidaturesDocumentStatus,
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

type Appel = {
  deadline: DateOnly | null;
  id: string;
  publishedOn: DateOnly | null;
  /** the version signed by the president is attached: it stands for a document even when none was generated */
  signed: boolean;
  status: AppelACandidaturesStatus;
  targetPositions: readonly TargetPosition[];
  type: AppelACandidaturesType;
};

type Document = {
  date: DateOnly;
  html: string | null;
  recipients: readonly Recipient[];
  signatory: UserFonctionAuCsmEnum;
  status: AppelACandidaturesDocumentStatus;
};
type DocumentState = Pick<Document, 'status'> | null;

export function canGenerateDocument(
  appel: Pick<Appel, 'deadline' | 'status'>,
  document: DocumentState,
  today: DateOnly,
): boolean {
  return document === null && appel.status === 'UNPUBLISHED' && !expiredBeforePublication(appel, today);
}

/**
 * the signed version is removed first: it would no longer match the text. Once its appel is published only an
 * administrator edits it: a change has it signed again
 */
export function canEditDocument(
  appel: Pick<Appel, 'status'>,
  document: DocumentState,
  actor: Pick<DocumentActor, 'isAdmin'>,
): boolean {
  return !!document && document.status !== 'SIGNED' && canChange({ status: appel.status }, actor);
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

/** the website of the CSM keeps a document for a published appel */
export function canDeleteDocument(appel: Pick<Appel, 'status'>, document: DocumentState): boolean {
  return appel.status === 'UNPUBLISHED' && document?.status === 'DRAFT';
}

export const APPEL_A_CANDIDATURES_SIGNATORIES = ['PRESIDENT_SIEGE', 'PRESIDENT_SUPPLEANT_SIEGE'] as const;
export type AppelACandidaturesSignatory = (typeof APPEL_A_CANDIDATURES_SIGNATORIES)[number];

/** only an appel of the Cour de cassation may be signed by the président suppléant */
export function signatoriesOf(type: AppelACandidaturesType): readonly AppelACandidaturesSignatory[] {
  return type === 'CCASS' ? APPEL_A_CANDIDATURES_SIGNATORIES : [];
}

/** a fonction au CSM without a holder is still offered so that the screen never picks the other one silently */
export function signatoryChoicesOf(
  type: AppelACandidaturesType,
  holders: readonly {
    firstName: string;
    fonctionAuCsm: UserFonctionAuCsmEnum | null;
    gender: GenderEnum;
    lastName: string;
  }[],
): { id: AppelACandidaturesSignatory; label: string }[] {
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

/** an appel no longer of the Cour de cassation is signed by the president whatever was chosen before */
export function signatoryOf(
  type: AppelACandidaturesType,
  chosen: UserFonctionAuCsmEnum,
): AppelACandidaturesSignatory {
  return signatoriesOf(type).find((signatory) => signatory === chosen) ?? 'PRESIDENT_SIEGE';
}

export class DocumentAlreadyGenerated extends Error {}
export class AppelAlreadySigned extends Error {}
export class DocumentChangedWhileValidated extends Error {}
export class DocumentLocked extends Error {}
/** the website of the CSM lists a published appel with its document */
export class PublishedDocumentKept extends Error {}
export class DocumentValidationRefused extends Error {}
export class MissingDocument extends Error {}
export class PastAppelDocument extends Error {}
export class SignatoryRefused extends Error {}

/** a null signatory is the president and a profiled post without a precision typed keeps its own */
type Metadata = {
  date: DateOnly;
  deadline: DateOnly | null;
  precisions: readonly PositionPrecision[];
  publishedOn: DateOnly | null;
  signatory: AppelACandidaturesSignatory | null;
};
type DocumentDates = { date: DateOnly; deadline: DateOnly; publishedOn: DateOnly };
type DocumentMetadata = DocumentDates & {
  recipients: readonly Recipient[];
  signatory: AppelACandidaturesSignatory;
  targetPositions: readonly TargetPosition[];
};

function validated(
  metadata: Omit<Metadata, 'precisions'>,
  type: AppelACandidaturesType,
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
  appel: Appel,
  typed: readonly PositionPrecision[],
  knownProfiledPosts: readonly KnownProfiledPost[],
): TargetPosition[] {
  const lines = appel.targetPositions.map((line) => {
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
} as const satisfies Record<string, AppelACandidaturesField>;
export const DOCUMENT_METADATA = Object.keys(METADATA_FIELDS) as (keyof typeof METADATA_FIELDS)[];

/** the metadata the template of each type prints, which a text rewritten by hand gives way to */
export function printedMetadataOf(type: AppelACandidaturesType): readonly (keyof typeof METADATA_FIELDS)[] {
  return DOCUMENT_METADATA.filter((metadata) => printedFieldsOf(type).includes(METADATA_FIELDS[metadata]));
}

const TEXT_CHANGED: AppelACandidaturesChangedField = {
  ...NO_TYPE,
  change: 'CHANGED',
  dateAfter: null,
  dateBefore: null,
  field: 'DOCUMENT_TEXT',
};

const SIGNATORY_CHANGED: AppelACandidaturesChangedField = { ...TEXT_CHANGED, field: 'DOCUMENT_SIGNATORY' };
const PRECISION_CHANGED: AppelACandidaturesChangedField = { ...TEXT_CHANGED, field: 'POSITION_PRECISION' };
const RECIPIENTS_CHANGED: AppelACandidaturesChangedField = { ...TEXT_CHANGED, field: 'DOCUMENT_RECIPIENTS' };

function dateFields(
  dates: readonly [AppelACandidaturesField, DateOnly | null, DateOnly | null][],
): AppelACandidaturesChangedField[] {
  return dates.flatMap(([field, dateBefore, dateAfter]) => {
    const change = valueChangeOf(dateBefore, dateAfter, (a, b) => a.equals(b));
    return change ? [{ ...NO_TYPE, change, dateAfter, dateBefore, field }] : [];
  });
}

export class AppelACandidaturesDocumentGenerated {
  constructor(
    readonly authorId: string,
    readonly fields: readonly AppelACandidaturesChangedField[],
    readonly foundProfiledPostIds: readonly string[],
    readonly id: string,
    readonly metadata: DocumentMetadata,
    readonly precisions: readonly PrecisionChange[],
  ) {}
}

export class AppelACandidaturesDocumentUpdated {
  constructor(
    readonly authorId: string,
    /** its pdf no longer matches the appel: the journal records an update of the document rather than of the appel */
    readonly backToDraft: boolean,
    readonly fields: readonly AppelACandidaturesChangedField[],
    readonly foundProfiledPostIds: readonly string[],
    /** null follows the appel again and undefined keeps the text */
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

export class AppelACandidaturesDocumentValidated {
  constructor(
    readonly authorId: string,
    readonly id: string,
    readonly pdfId: string,
  ) {}
}

export class AppelACandidaturesDocumentDeleted {
  constructor(
    readonly authorId: string,
    readonly id: string,
  ) {}
}

export type AppelACandidaturesDocumentEvent =
  | AppelACandidaturesDocumentDeleted
  | AppelACandidaturesDocumentGenerated
  | AppelACandidaturesDocumentUpdated
  | AppelACandidaturesDocumentValidated;

export class AppelACandidaturesDocument {
  readonly #messages: AppelACandidaturesDocumentEvent[] = [];

  private constructor(
    private readonly appel: Appel,
    private readonly document: Document | null,
    /** the civilities changed last on a document */
    private readonly proposedRecipients: readonly Recipient[],
  ) {}

  get messages(): readonly AppelACandidaturesDocumentEvent[] {
    return this.#messages;
  }

  static from(props: {
    appel: Appel;
    document: Document | null;
    proposedRecipients: readonly Recipient[];
  }): AppelACandidaturesDocument {
    return new AppelACandidaturesDocument(props.appel, props.document, props.proposedRecipients);
  }

  /** the dates and the precisions of the appel are confirmed at once */
  generate(command: Metadata & KnownProfiledPosts & { actor: DocumentActor; today: DateOnly }): void {
    if (this.document) throw new DocumentAlreadyGenerated();
    if (this.appel.status === 'PUBLISHED') throw new PublishedAppelLocked();
    if (this.appel.signed) throw new AppelAlreadySigned();
    const metadata = {
      ...validated(command, this.appel.type),
      recipients: this.proposedRecipients,
      targetPositions: precisionsOf(this.appel, command.precisions, command.knownProfiledPosts),
    };
    // the deadline confirmed rather than the one saved
    if (!canGenerateDocument({ ...this.appel, deadline: metadata.deadline }, this.document, command.today))
      throw new PastAppelDocument();

    const precisions = precisionChangesOf(this.appel.targetPositions, metadata.targetPositions);
    this.#messages.push(
      new AppelACandidaturesDocumentGenerated(
        command.actor.id,
        [...this.appelDateFields(metadata), ...(precisions.length > 0 ? [PRECISION_CHANGED] : [])],
        profiledPostsFoundByPrecision(this.appel.targetPositions, metadata.targetPositions),
        this.appel.id,
        metadata,
        precisions,
      ),
    );
  }

  /** a change of what the document prints replaces a rewritten text with a generated one as on a notice */
  update(command: Metadata & KnownProfiledPosts & { actor: DocumentActor; today: DateOnly }): void {
    const document = this.editable(command.actor);
    const metadata = {
      ...validated(command, this.appel.type),
      recipients: document.recipients,
      targetPositions: precisionsOf(this.appel, command.precisions, command.knownProfiledPosts),
    };
    ensureStaysOnline(this.appel, metadata.publishedOn, command.today);
    const signatoryChanged = signatoryOf(this.appel.type, document.signatory) !== metadata.signatory;
    const precisions = precisionChangesOf(this.appel.targetPositions, metadata.targetPositions);
    const fields = [
      ...dateFields([['DOCUMENT_DATE', document.date, metadata.date]]),
      ...(signatoryChanged ? [SIGNATORY_CHANGED] : []),
      ...this.appelDateFields(metadata),
      ...(precisions.length > 0 ? [PRECISION_CHANGED] : []),
    ];
    const printedChanged = changesPrinted(this.appel.type, fields);
    if (fields.length > 0)
      this.record(
        command.actor,
        metadata,
        fields,
        document.html !== null && printedChanged ? null : undefined,
        precisions,
        [],
        profiledPostsFoundByPrecision(this.appel.targetPositions, metadata.targetPositions),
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

    const printed = printedFieldsOf(this.appel.type).includes('DOCUMENT_RECIPIENTS');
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
      new AppelACandidaturesDocumentValidated(command.actor.id, this.appel.id, command.pdfId),
    );
  }

  delete(actor: DocumentActor): void {
    if (this.appel.status === 'PUBLISHED') throw new PublishedDocumentKept();
    const document = this.editable(actor);
    if (!canDeleteDocument(this.appel, document)) throw new DocumentLocked();

    this.#messages.push(new AppelACandidaturesDocumentDeleted(actor.id, this.appel.id));
  }

  /** undefined keeps the text and null generates it again */
  private record(
    actor: DocumentActor,
    metadata: DocumentMetadata,
    fields: readonly AppelACandidaturesChangedField[],
    html: string | null | undefined,
    precisions: readonly PrecisionChange[],
    changedRecipients: readonly Recipient[] = [],
    foundProfiledPostIds: readonly string[] = [],
  ) {
    const text = html === undefined ? [] : [TEXT_CHANGED];
    const printed = html !== undefined || changesPrinted(this.appel.type, fields);
    this.#messages.push(
      new AppelACandidaturesDocumentUpdated(
        actor.id,
        printed,
        [...fields, ...text],
        foundProfiledPostIds,
        html,
        this.appel.id,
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
    if (!canEditDocument(this.appel, this.document, actor)) throw new PublishedAppelLocked();

    return this.document;
  }

  private metadataOf(document: Document): DocumentMetadata {
    const { deadline, publishedOn, targetPositions, type } = this.appel;
    const signatory = signatoryOf(type, document.signatory);
    return {
      ...validated({ date: document.date, deadline, publishedOn, signatory }, type),
      recipients: document.recipients,
      targetPositions,
    };
  }

  private appelDateFields(metadata: DocumentDates): AppelACandidaturesChangedField[] {
    return dateFields([
      ['PUBLISHED_ON', this.appel.publishedOn, metadata.publishedOn],
      ['DEADLINE', this.appel.deadline, metadata.deadline],
    ]);
  }
}
