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
  type PostePrecision,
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
import {
  type Destinataire,
  destinatairesChanged,
  destinatairesOf,
} from './appel-a-candidatures-destinataires';
import { expiredBeforePublication } from './appel-a-candidatures-period';
import {
  type KnownPosteProfile,
  type KnownPostesProfiles,
  type TargetPoste,
  postesProfilesFoundByPrecision,
  withKnownPostesProfiles,
} from './target-poste';

export const APPEL_A_CANDIDATURES_DOCUMENT_STATUSES = ['DRAFT', 'VALIDATED', 'SIGNED', 'PUBLISHED'] as const;
export type AppelACandidaturesDocumentStatus = (typeof APPEL_A_CANDIDATURES_DOCUMENT_STATUSES)[number];

/**
 * signed as soon as its signed version is attached, even without a validation or a generated document. An outdated
 * signed version gives way to the generated document, which is signed again: without one, it stays the document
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
  targetPostes: readonly TargetPoste[];
  type: AppelACandidaturesType;
};

type Document = {
  date: DateOnly;
  destinataires: readonly Destinataire[];
  html: string | null;
  signataire: UserFonctionAuCsmEnum;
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
 * the signed version is removed first: it would no longer match the text. Once the appel is published, only an
 * administrator edits it
 */
export function canEditDocument(
  appel: Pick<Appel, 'status'>,
  document: DocumentState,
  actor: Pick<DocumentActor, 'isAdmin'>,
): boolean {
  return !!document && document.status !== 'SIGNED' && canChange({ status: appel.status }, actor);
}

/** an outdated document stays validatable: its banner tells the SG, who may accept the text as it was rewritten */
export function canValidateDocument(document: DocumentState, actor: Omit<DocumentActor, 'id'>): boolean {
  return document?.status === 'DRAFT' && (actor.isAdmin || isSecretaireGeneralOrAdjoint(actor.fonctionAuCsm));
}

/** its signed version is online: a change has it signed again */
export function documentEditNeedsConfirmation(document: DocumentState): boolean {
  return document?.status === 'PUBLISHED';
}

/** the website of the CSM keeps a document for a published appel */
export function canDeleteDocument(appel: Pick<Appel, 'status'>, document: DocumentState): boolean {
  return appel.status === 'UNPUBLISHED' && document?.status === 'DRAFT';
}

export const APPEL_A_CANDIDATURES_SIGNATAIRES = ['PRESIDENT_SIEGE', 'PRESIDENT_SUPPLEANT_SIEGE'] as const;
export type AppelACandidaturesSignataire = (typeof APPEL_A_CANDIDATURES_SIGNATAIRES)[number];

/** only an appel of the Cour de cassation may be signed by the président suppléant */
export function signatairesOf(type: AppelACandidaturesType): readonly AppelACandidaturesSignataire[] {
  return type === 'CCASS' ? APPEL_A_CANDIDATURES_SIGNATAIRES : [];
}

/** a fonction au CSM without a holder is still offered so that the screen never picks the other one silently */
export function signataireChoicesOf(
  type: AppelACandidaturesType,
  users: readonly {
    firstName: string;
    fonctionAuCsm: UserFonctionAuCsmEnum | null;
    gender: GenderEnum;
    lastName: string;
  }[],
): { id: AppelACandidaturesSignataire; label: string }[] {
  return signatairesOf(type).map((id) => {
    const user = users.find(({ fonctionAuCsm }) => fonctionAuCsm === id);
    return {
      id,
      label: user
        ? `${adminUserRoleLabel(id, user.gender)} : ${fullname(user)}`
        : `${adminUserRoleLabel(id, undefined)} : aucun compte n'a ce titre`,
    };
  });
}

/** an appel no longer of the Cour de cassation is signed by the president whatever was chosen before */
export function signataireOf(
  type: AppelACandidaturesType,
  chosen: UserFonctionAuCsmEnum,
): AppelACandidaturesSignataire {
  return signatairesOf(type).find((signataire) => signataire === chosen) ?? 'PRESIDENT_SIEGE';
}

export class DocumentAlreadyGenerated extends Error {}
export class AppelAlreadySigned extends Error {}
export class DocumentChangedWhileValidated extends Error {}
export class DocumentLocked extends Error {}
export class PublishedDocumentKept extends Error {}
export class DocumentValidationRefused extends Error {}
export class MissingDocument extends Error {}
export class PastAppelDocument extends Error {}
export class SignataireRefused extends Error {}

/** a null signataire is the president and a precision left out keeps the one of the line */
type Metadata = {
  date: DateOnly;
  deadline: DateOnly | null;
  precisions: readonly PostePrecision[];
  publishedOn: DateOnly | null;
  signataire: AppelACandidaturesSignataire | null;
};
type DocumentDates = { date: DateOnly; deadline: DateOnly; publishedOn: DateOnly };
type DocumentMetadata = DocumentDates & {
  destinataires: readonly Destinataire[];
  signataire: AppelACandidaturesSignataire;
  targetPostes: readonly TargetPoste[];
};

function validated(
  metadata: Omit<Metadata, 'precisions'>,
  type: AppelACandidaturesType,
): Omit<DocumentMetadata, 'destinataires' | 'targetPostes'> {
  const { deadline, publishedOn } = metadata;
  if (!deadline || !publishedOn) throw new DocumentDatesRequired();
  if (deadline.toDate() < publishedOn.toDate()) throw new DeadlineBeforePublication();
  const signataire = metadata.signataire ?? 'PRESIDENT_SIEGE';
  if (signataireOf(type, signataire) !== signataire) throw new SignataireRefused();

  return { date: metadata.date, deadline, publishedOn, signataire };
}

/** a precision typed replaces the one of the profiled poste and names the known poste it names */
function precisionsOf(
  appel: Appel,
  typed: readonly PostePrecision[],
  knownPostesProfiles: readonly KnownPosteProfile[],
): TargetPoste[] {
  const lines = appel.targetPostes.map((line) => {
    if (!line.profiled) return line;
    const value = (typed.find(({ id }) => id === line.id) ?? line).precision?.trim();
    if (!value) throw new PrecisionRequired();
    return { ...line, precision: value };
  });
  ensureDistinctPrecisions(lines);
  return withKnownPostesProfiles(lines, knownPostesProfiles);
}

const NO_TYPE = { typeAfter: null, typeBefore: null };

const METADATA_FIELDS = {
  date: 'DOCUMENT_DATE',
  deadline: 'DEADLINE',
  destinataires: 'DOCUMENT_DESTINATAIRES',
  precisions: 'POSTE_PRECISION',
  publishedOn: 'PUBLISHED_ON',
  signataire: 'DOCUMENT_SIGNATAIRE',
} as const satisfies Record<string, AppelACandidaturesField>;
export const DOCUMENT_METADATA = Object.keys(METADATA_FIELDS) as (keyof typeof METADATA_FIELDS)[];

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

const SIGNATAIRE_CHANGED: AppelACandidaturesChangedField = { ...TEXT_CHANGED, field: 'DOCUMENT_SIGNATAIRE' };
const PRECISION_CHANGED: AppelACandidaturesChangedField = { ...TEXT_CHANGED, field: 'POSTE_PRECISION' };
const DESTINATAIRES_CHANGED: AppelACandidaturesChangedField = {
  ...TEXT_CHANGED,
  field: 'DOCUMENT_DESTINATAIRES',
};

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
    readonly foundPosteProfileIds: readonly string[],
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
    readonly foundPosteProfileIds: readonly string[],
    /** null follows the appel again and undefined keeps the text */
    readonly html: string | null | undefined,
    readonly id: string,
    readonly metadata: DocumentMetadata,
    readonly precisions: readonly PrecisionChange[],
    readonly signedVersionOutdated: boolean,
    /** only those changed so that another document keeps proposing its own */
    readonly changedDestinataires: readonly Destinataire[] = [],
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
    private readonly proposedDestinataires: readonly Destinataire[],
  ) {}

  get messages(): readonly AppelACandidaturesDocumentEvent[] {
    return this.#messages;
  }

  static from(props: {
    appel: Appel;
    document: Document | null;
    proposedDestinataires: readonly Destinataire[];
  }): AppelACandidaturesDocument {
    return new AppelACandidaturesDocument(props.appel, props.document, props.proposedDestinataires);
  }

  generate(command: Metadata & KnownPostesProfiles & { actor: DocumentActor; today: DateOnly }): void {
    if (this.document) throw new DocumentAlreadyGenerated();
    if (this.appel.status === 'PUBLISHED') throw new PublishedAppelLocked();
    if (this.appel.signed) throw new AppelAlreadySigned();
    const metadata = {
      ...validated(command, this.appel.type),
      destinataires: this.proposedDestinataires,
      targetPostes: precisionsOf(this.appel, command.precisions, command.knownPostesProfiles),
    };
    if (!canGenerateDocument({ ...this.appel, deadline: metadata.deadline }, this.document, command.today))
      throw new PastAppelDocument();

    const precisions = precisionChangesOf(this.appel.targetPostes, metadata.targetPostes);
    this.#messages.push(
      new AppelACandidaturesDocumentGenerated(
        command.actor.id,
        [...this.appelDateFields(metadata), ...(precisions.length > 0 ? [PRECISION_CHANGED] : [])],
        postesProfilesFoundByPrecision(this.appel.targetPostes, metadata.targetPostes),
        this.appel.id,
        metadata,
        precisions,
      ),
    );
  }

  /** a change of what the document prints replaces a rewritten text with a generated one as on a notice */
  update(command: Metadata & KnownPostesProfiles & { actor: DocumentActor; today: DateOnly }): void {
    const document = this.editable(command.actor);
    const metadata = {
      ...validated(command, this.appel.type),
      destinataires: document.destinataires,
      targetPostes: precisionsOf(this.appel, command.precisions, command.knownPostesProfiles),
    };
    ensureStaysOnline(this.appel, metadata.publishedOn, command.today);
    const signataireChanged = signataireOf(this.appel.type, document.signataire) !== metadata.signataire;
    const precisions = precisionChangesOf(this.appel.targetPostes, metadata.targetPostes);
    const fields = [
      ...dateFields([['DOCUMENT_DATE', document.date, metadata.date]]),
      ...(signataireChanged ? [SIGNATAIRE_CHANGED] : []),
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
        postesProfilesFoundByPrecision(this.appel.targetPostes, metadata.targetPostes),
      );
  }

  editText(command: { actor: DocumentActor; html: string | null }): void {
    const document = this.editable(command.actor);
    if (command.html === document.html) return;

    this.record(command.actor, this.metadataOf(document), [], command.html, []);
  }

  changeDestinataires(command: { actor: DocumentActor; destinataires: readonly Destinataire[] }): void {
    const document = this.editable(command.actor);
    const destinataires = destinatairesOf(document.destinataires, command.destinataires);
    const changed = destinataires.filter((destinataire) =>
      destinatairesChanged(document.destinataires, [destinataire]),
    );
    if (changed.length === 0) return;

    const printed = printedFieldsOf(this.appel.type).includes('DOCUMENT_DESTINATAIRES');
    this.record(
      command.actor,
      { ...this.metadataOf(document), destinataires },
      [DESTINATAIRES_CHANGED],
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

  private record(
    actor: DocumentActor,
    metadata: DocumentMetadata,
    fields: readonly AppelACandidaturesChangedField[],
    html: string | null | undefined,
    precisions: readonly PrecisionChange[],
    changedDestinataires: readonly Destinataire[] = [],
    foundPosteProfileIds: readonly string[] = [],
  ) {
    const text = html === undefined ? [] : [TEXT_CHANGED];
    const printed = html !== undefined || changesPrinted(this.appel.type, fields);
    this.#messages.push(
      new AppelACandidaturesDocumentUpdated(
        actor.id,
        printed,
        [...fields, ...text],
        foundPosteProfileIds,
        html,
        this.appel.id,
        metadata,
        precisions,
        outdatesSignedVersion(printed, this.document),
        changedDestinataires,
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
    const { deadline, publishedOn, targetPostes, type } = this.appel;
    const signataire = signataireOf(type, document.signataire);
    return {
      ...validated({ date: document.date, deadline, publishedOn, signataire }, type),
      destinataires: document.destinataires,
      targetPostes,
    };
  }

  private appelDateFields(metadata: DocumentDates): AppelACandidaturesChangedField[] {
    return dateFields([
      ['PUBLISHED_ON', this.appel.publishedOn, metadata.publishedOn],
      ['DEADLINE', this.appel.deadline, metadata.deadline],
    ]);
  }
}
