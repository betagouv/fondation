import { DateOnly } from '../../../utils/date-only';
import { frenchDate } from '../../../utils/french-date';
import { lowerFirst, requiresElision } from '../../../utils/french-words';
import { makeId } from '../../../utils/id';
import {
  COUR_DE_CASSATION_POSITION_TITLES,
  COUR_DE_CASSATION_POSITIONS,
  type CourDeCassationPosition,
} from '../../shared/cour-de-cassation-position.enum';
import { COUR_D_APPEL_TYPE_IDS } from '../../shared/juridiction';

import type { CallForApplicationsDocumentStatus } from './call-for-applications-document';
import { expiredBeforePublication, isVisibleToCandidates } from './call-for-applications-period';
import {
  generalCallHeadOfJuridictionTitlesOf,
  headOfJuridictionTitlesOf,
} from './call-for-applications-posts';
import {
  headsChamber,
  isProfilable,
  type KnownProfiledPost,
  type KnownProfiledPosts,
  precisionKeyOf,
  type RequestedTargetPosition,
  sortedTargetPositions,
  type TargetPosition,
  targetPositionLabelOf,
  profiledPostsFoundByPrecision,
  withKnownProfiledPosts,
} from './target-position';

export const CALL_FOR_APPLICATIONS_TYPES = ['GENERAL', 'SPECIFIC', 'CCASS'] as const;
export type CallForApplicationsType = (typeof CALL_FOR_APPLICATIONS_TYPES)[number];

export const CALL_FOR_APPLICATIONS_STATUSES = ['UNPUBLISHED', 'PUBLISHED'] as const;
export type CallForApplicationsStatus = (typeof CALL_FOR_APPLICATIONS_STATUSES)[number];

const TYPE_LABELS: Record<CallForApplicationsType, string> = {
  CCASS: 'Cour de cassation',
  GENERAL: 'Général',
  SPECIFIC: 'Spécifique',
};

/** what each type of call targets: a general call targets the head of every juridiction of the types it picks */
const TYPE_SCOPES: Record<CallForApplicationsType, string> = {
  CCASS: 'Vise les postes de la Cour de cassation choisis',
  GENERAL: "Vise la présidence de toutes les cours d'appel, de tous les tribunaux judiciaires ou des deux",
  SPECIFIC: 'Vise la présidence des juridictions choisies',
};

/** what the agent picks as the target of a call */
export const TARGET_PICKS = ['JURIDICTION_TYPES', 'JURIDICTIONS', 'POSITIONS'] as const;
export type TargetPick = (typeof TARGET_PICKS)[number];

const TYPE_TARGET_PICKS: Record<CallForApplicationsType, TargetPick> = {
  CCASS: 'POSITIONS',
  GENERAL: 'JURIDICTION_TYPES',
  SPECIFIC: 'JURIDICTIONS',
};

export function targetPickOf(type: CallForApplicationsType): TargetPick {
  return TYPE_TARGET_PICKS[type];
}

/** a specific call targets the head of a cour d'appel or of a tribunal judiciaire, a general call of all those of a type */
export const TARGET_JURIDICTION_TYPES = ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'] as const;
export type TargetJuridictionType = (typeof TARGET_JURIDICTION_TYPES)[number];

const TARGET_JURIDICTION_TYPE_LABELS: Record<TargetJuridictionType, string> = {
  COUR_D_APPEL: "Cours d'appel",
  TRIBUNAL_JUDICIAIRE: 'Tribunaux judiciaires',
};

const TARGET_JURIDICTION_TYPES_IN_SENTENCE: Record<TargetJuridictionType, string> = {
  COUR_D_APPEL: "cours d'appel",
  TRIBUNAL_JUDICIAIRE: 'tribunaux judiciaires',
};

export function targetJuridictionTypeInSentenceOf(type: TargetJuridictionType): string {
  return TARGET_JURIDICTION_TYPES_IN_SENTENCE[type];
}

export const GUIDELINES_ADAPTATION_LABEL =
  "Adaptation aux lignes directrices de gestion sur la durée d'affectation du poste actuel";

export function targetJuridictionTypeOptionOf(id: TargetJuridictionType) {
  return { id, label: TARGET_JURIDICTION_TYPE_LABELS[id] };
}

/** the type of a juridiction that a specific call may target (any other juridiction counts as a tribunal judiciaire) */
export function targetJuridictionTypeOf(typeJur: string): TargetJuridictionType {
  return COUR_D_APPEL_TYPE_IDS.includes(typeJur) ? 'COUR_D_APPEL' : 'TRIBUNAL_JUDICIAIRE';
}

export type LolfiJuridiction = {
  codejur: string;
  libelle: string | null;
  typeJur: string;
  ville_jur: string | null;
};

/** the cours d'appel first then the tribunaux judiciaires with each group by city (then by id) */
export function sortedJuridictions<T extends LolfiJuridiction>(juridictions: readonly T[]): T[] {
  const rank = (juridiction: T) =>
    TARGET_JURIDICTION_TYPES.indexOf(targetJuridictionTypeOf(juridiction.typeJur));
  const city = (juridiction: T) => juridiction.ville_jur ?? juridiction.codejur;
  return juridictions.toSorted(
    (a, b) => rank(a) - rank(b) || city(a).localeCompare(city(b), 'fr') || a.codejur.localeCompare(b.codejur),
  );
}

const ARTICLES_IN_SHORT_LABEL: Record<string, string> = {
  "d'": '',
  'de ': '',
  'de la ': 'La ',
  'des ': 'Les ',
  'du ': 'Le ',
};

export function juridictionLabelOf(juridiction: Pick<LolfiJuridiction, 'codejur' | 'libelle'>): string {
  return juridiction.libelle ?? juridiction.codejur;
}

function shortJuridictionLabelOf(juridiction: LolfiJuridiction): string {
  const match = juridiction.libelle && /^.+? (d'|de la |de |des |du )(\p{Lu}.*)$/u.exec(juridiction.libelle);
  return match
    ? `${juridiction.typeJur} ${ARTICLES_IN_SHORT_LABEL[match[1]!]}${match[2]}`
    : juridictionLabelOf(juridiction);
}

export function targetJuridictionOf(juridiction: LolfiJuridiction) {
  return {
    id: juridiction.codejur,
    label: juridictionLabelOf(juridiction),
    shortLabel: shortJuridictionLabelOf(juridiction),
    type: targetJuridictionTypeOf(juridiction.typeJur),
  };
}

/** each position once from the highest to the lowest since the base returns them in any order */
export function sortedByHierarchy(positions: readonly CourDeCassationPosition[]): CourDeCassationPosition[] {
  return COUR_DE_CASSATION_POSITIONS.filter((position) => positions.includes(position));
}

export function targetPositionOf(id: CourDeCassationPosition) {
  return { id, label: COUR_DE_CASSATION_POSITION_TITLES[id].man };
}

export const POSITION_PRECISION_MAX_LENGTH = 500;

/** "Précision du poste profilé de conseiller" with a number among several profiled posts of the position */
export function positionPrecisionLabelOf(
  line: Pick<TargetPosition, 'id' | 'position'>,
  lines: readonly Pick<TargetPosition, 'id' | 'position' | 'profiled'>[],
): string {
  const title = lowerFirst(COUR_DE_CASSATION_POSITION_TITLES[line.position].man);
  const profiled = lines.filter(({ position, profiled }) => profiled && position === line.position);
  const rank = profiled.length > 1 ? ` n° ${profiled.findIndex(({ id }) => id === line.id) + 1}` : '';
  return `Précision du poste profilé ${requiresElision(title) ? "d'" : 'de '}${title}${rank}`;
}

/** what a typed precision changes: the line it details */
export type PositionPrecision = { id: string; precision: string | null };

const NAMED_TARGETS_MAX = 3;

/** a few names then the count of the others: "A, B, C et 37 autres" */
function shortList(labels: readonly string[]): string {
  // a single other is named rather than counted: "et 1 autres" would read wrong
  const named = labels.length > NAMED_TARGETS_MAX + 1 ? labels.slice(0, NAMED_TARGETS_MAX) : labels;
  const others = labels.length - named.length;
  return new Intl.ListFormat('fr').format(others > 0 ? [...named, `${others} autres`] : named);
}

const TYPES_IN_SENTENCE: Record<CallForApplicationsType, string> = {
  CCASS: 'de la Cour de cassation',
  GENERAL: 'général',
  SPECIFIC: 'spécifique',
};

/** the type after "l'appel à candidatures" in a sentence */
export function callForApplicationsTypeInSentenceOf(type: CallForApplicationsType): string {
  return TYPES_IN_SENTENCE[type];
}

export function callForApplicationsHeadingOf(type: CallForApplicationsType): string {
  return `Appel à candidatures ${TYPES_IN_SENTENCE[type]}`;
}

const parisTime = new Intl.DateTimeFormat('fr', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
});

/** a call has no name of its own: the action log tells two calls apart by the time of their creation */
export function callForApplicationsLogLabelOf(call: {
  createdAt: Date;
  type: CallForApplicationsType;
}): string {
  return `${callForApplicationsHeadingOf(call.type)} ${creationOf(call.createdAt)}`;
}

/** its history outlives it, but not its type */
export function deletedCallForApplicationsLogLabelOf(call: { createdAt: Date }): string {
  return `Appel à candidatures ${creationOf(call.createdAt)} (supprimé)`;
}

function creationOf(createdAt: Date): string {
  return `créé le ${frenchDate(DateOnly.fromInstantInParis(createdAt))} à ${parisTime.format(createdAt)}`;
}

/** the positions a call targets as its page names them: "Premier président de cour d'appel et président de tribunal judiciaire" */
export function callForApplicationsTitleOf(call: {
  juridictions: readonly { typeJur: string }[];
  targetJuridictionTypes: readonly TargetJuridictionType[];
  targetPositions: readonly Pick<TargetPosition, 'position'>[];
  type: CallForApplicationsType;
}): string {
  const titles = {
    JURIDICTIONS: headOfJuridictionTitlesOf(call.juridictions),
    JURIDICTION_TYPES: generalCallHeadOfJuridictionTitlesOf(call.targetJuridictionTypes),
    POSITIONS: sortedByHierarchy(call.targetPositions.map(({ position }) => position)).map(
      (position) => COUR_DE_CASSATION_POSITION_TITLES[position].man,
    ),
  }[targetPickOf(call.type)];
  return new Intl.ListFormat('fr').format(
    titles.map((title, index) => (index === 0 ? title : lowerFirst(title))),
  );
}

/** "Cours d'appel et tribunaux judiciaires" */
function juridictionTypesLabelOf(types: readonly TargetJuridictionType[]): string {
  return new Intl.ListFormat('fr').format(
    types.map((type, index) =>
      index === 0 ? TARGET_JURIDICTION_TYPE_LABELS[type] : lowerFirst(TARGET_JURIDICTION_TYPE_LABELS[type]),
    ),
  );
}

export function targetLabelOf(call: {
  targetJuridictions: readonly { label: string }[];
  targetJuridictionTypes: readonly TargetJuridictionType[];
  targetPositions: readonly Pick<TargetPosition, 'chamber' | 'position' | 'profiled'>[];
  type: CallForApplicationsType;
}) {
  switch (targetPickOf(call.type)) {
    case 'JURIDICTION_TYPES':
      return juridictionTypesLabelOf(call.targetJuridictionTypes);
    case 'JURIDICTIONS':
      return shortList(call.targetJuridictions.map(({ label }) => label));
    case 'POSITIONS':
      return shortList(sortedTargetPositions(call.targetPositions).map(targetPositionLabelOf));
  }
}

const STATUS_LABELS: Record<CallForApplicationsStatus, string> = {
  PUBLISHED: 'Publié',
  UNPUBLISHED: 'Non publié',
};

export const CALL_FOR_APPLICATIONS_ACTIONS = [
  'CREATED',
  'UPDATED',
  'DELETED',
  'DOCUMENT_GENERATED',
  'DOCUMENT_UPDATED',
  'DOCUMENT_VALIDATED',
  'DOCUMENT_DELETED',
  'PUBLISHED',
] as const;
export type CallForApplicationsAction = (typeof CALL_FOR_APPLICATIONS_ACTIONS)[number];

/** in the order of the form: the history lists them so */
export const CALL_FOR_APPLICATIONS_FIELDS = [
  'PUBLISHED_ON',
  'DEADLINE',
  'TYPE',
  'TARGET_JURIDICTION_TYPES',
  'TARGET_JURIDICTIONS',
  'GUIDELINES_ADAPTATION',
  'TARGET_POSITIONS',
  'PROFILED_POSITIONS',
  'POSITION_PRECISION',
  'PROFILED_POST',
  'COMMENT',
  'DOCUMENT_DATE',
  'DOCUMENT_RECIPIENTS',
  'DOCUMENT_SIGNATORY',
  'DOCUMENT_TEXT',
  'ATTACHMENT',
  'DOCUMENT_SIGNED',
] as const;
export type CallForApplicationsField = (typeof CALL_FOR_APPLICATIONS_FIELDS)[number];

/** every template opens on its recipients and ends on the deadline then the date and the signatory */
const LETTER_FIELDS: readonly CallForApplicationsField[] = [
  'TYPE',
  'DOCUMENT_RECIPIENTS',
  'DEADLINE',
  'DOCUMENT_DATE',
  'DOCUMENT_SIGNATORY',
];

/**
 * what the template of each type prints: from the call a change of one outdates a text rewritten by hand and sends a
 * validated document back to draft while from the document it generates the text again
 */
const PRINTED_FIELDS: Record<CallForApplicationsType, readonly CallForApplicationsField[]> = {
  CCASS: [
    ...LETTER_FIELDS,
    'TARGET_POSITIONS',
    'PROFILED_POSITIONS',
    'POSITION_PRECISION',
    'GUIDELINES_ADAPTATION',
  ],
  GENERAL: [...LETTER_FIELDS, 'TARGET_JURIDICTION_TYPES'],
  SPECIFIC: [...LETTER_FIELDS, 'TARGET_JURIDICTIONS', 'GUIDELINES_ADAPTATION'],
};

export function printedFieldsOf(type: CallForApplicationsType): readonly CallForApplicationsField[] {
  return PRINTED_FIELDS[type];
}

export function changesPrinted(
  type: CallForApplicationsType,
  fields: readonly { field: CallForApplicationsField }[],
): boolean {
  return fields.some(({ field }) => PRINTED_FIELDS[type].includes(field));
}

/** the website of the CSM keeps the signed version of a published document until the next one */
export function outdatesSignedVersion(
  printed: boolean,
  document: { status: CallForApplicationsDocumentStatus } | null,
): boolean {
  return printed && document?.status === 'PUBLISHED';
}

/** what an update did to a field: the ones changed before this distinction read as CHANGED */
export const CALL_FOR_APPLICATIONS_FIELD_CHANGES = ['ADDED', 'CHANGED', 'REMOVED'] as const;
export type CallForApplicationsFieldChange = (typeof CALL_FOR_APPLICATIONS_FIELD_CHANGES)[number];

/** the dates or the types before and after a change (none for the other fields) */
type ChangedValues = {
  dateAfter: DateOnly | null;
  dateBefore: DateOnly | null;
  typeAfter: CallForApplicationsType | null;
  typeBefore: CallForApplicationsType | null;
};

/** a field an update changed as the journal keeps it */
export type CallForApplicationsChangedField = ChangedValues & {
  change: CallForApplicationsFieldChange;
  field: CallForApplicationsField;
};

/** the items of a list that an update added and removed */
export type AddedAndRemoved<T> = { added: readonly T[]; removed: readonly T[] };

export function addedAndRemoved<T>(before: readonly T[], after: readonly T[]): AddedAndRemoved<T> {
  return {
    added: after.filter((item) => !before.includes(item)),
    removed: before.filter((item) => !after.includes(item)),
  };
}

export function callForApplicationsTypeOf(id: CallForApplicationsType) {
  return { id, label: TYPE_LABELS[id] };
}

export function callForApplicationsTypeOptionOf(id: CallForApplicationsType) {
  return { scope: TYPE_SCOPES[id], targetPick: targetPickOf(id), type: callForApplicationsTypeOf(id) };
}

export function callForApplicationsStatusOf(id: CallForApplicationsStatus) {
  return { id, label: STATUS_LABELS[id] };
}

export class CallAlreadyPublished extends Error {}
/** a withdrawn application counts: the call stays the trace of what the magistrats applied to */
export class CallHasApplications extends Error {}
export class DeadlineBeforePublication extends Error {}
/** the document of a call prints both its dates */
export class DocumentDatesRequired extends Error {}
/** two profiled posts of a position carry the same precision */
export class PrecisionRepeated extends Error {}
export class ProfiledPostRepeated extends Error {}
/** a profiled post that does not exist or belongs to another position */
export class UnknownProfiledPost extends Error {}
/** the document of a call prints the precision of each profiled position */
export class PrecisionRequired extends Error {}
export class MissingTargetJuridiction extends Error {}
export class MissingTargetJuridictionType extends Error {}
export class MissingTargetPosition extends Error {}
export class ChamberRequired extends Error {}
/** the first president, a chamber or a post not profiled of a position appears once */
export class TargetPositionRepeated extends Error {}
export class OnlineCallPostponed extends Error {}
export class PublicationDatesChanged extends Error {}
/** carries the refusal the call shows: the mutation tells what the query told */
export class PublicationRefused extends Error {
  constructor(readonly refusal: string) {
    super();
  }
}
export class PublishedCallLocked extends Error {}
export class SignedDocumentLocked extends Error {}
export class SignedDocumentRequired extends Error {}
export class TypeLocked extends Error {}
export class UnprofilablePosition extends Error {}
export class UntargetableJuridiction extends Error {}
export class ValidatedDocumentLocked extends Error {}

/** a call signed without a generated document has a status but neither text nor pdf of its own */
type DocumentState = { isEdited: boolean; isGenerated: boolean; status: CallForApplicationsDocumentStatus };

type Metadata = {
  comment: string | null;
  deadline: DateOnly | null;
  /** the targeted juridictions for which a specific call waives the time on the current post the management guidelines ask */
  guidelinesAdaptations: readonly string[];
  publishedOn: DateOnly | null;
  /** the ids of the juridictions in the referential */
  targetJuridictions: readonly string[];
  /** the types of juridictions whose heads a general call targets */
  targetJuridictionTypes: readonly TargetJuridictionType[];
  targetPositions: readonly TargetPosition[];
  type: CallForApplicationsType;
};

type RequestedMetadata = Omit<Metadata, 'targetPositions'> & {
  targetPositions: readonly RequestedTargetPosition[];
};

/** a juridiction of the referential with its type and whether a call may target it now */
export type KnownJuridiction = { targetable: boolean; type: TargetJuridictionType };

/** the juridictions of the referential among those requested (a juridiction of another type is left out) */
type KnownJuridictions = { knownJuridictions: ReadonlyMap<string, KnownJuridiction> };

export function publicationOf<Change extends { action: CallForApplicationsAction }>(
  changesLatestFirst: readonly Change[],
): Change | null {
  return changesLatestFirst.find(({ action }) => action === 'PUBLISHED') ?? null;
}

/** candidates already reading the call would lose it from the website of the CSM until its new publication date */
export function ensureStaysOnline(
  call: { publishedOn: DateOnly | null; status: CallForApplicationsStatus },
  publishedOn: DateOnly | null,
  today: DateOnly,
): void {
  if (isVisibleToCandidates(call, today) && !isVisibleToCandidates({ ...call, publishedOn }, today))
    throw new OnlineCallPostponed();
}

/** a published call is already read by the magistrats */
export function changeNeedsConfirmation(call: { status: CallForApplicationsStatus }): boolean {
  return call.status === 'PUBLISHED';
}

/** a document prints the dates of its call and the precision of each profiled position */
export function documentMetadataRequired(call: { document: Pick<DocumentState, 'status'> | null }): boolean {
  return call.document !== null;
}

export type DocumentMetadata = {
  deadline: DateOnly | null;
  publishedOn: DateOnly | null;
  targetPositions: readonly Pick<TargetPosition, 'precision' | 'profiled'>[];
};

/** what a call lacks for a document to print it: the dates first */
export function documentMetadataMissing(call: DocumentMetadata): 'DATES' | 'PRECISION' | null {
  if (!call.deadline || !call.publishedOn) return 'DATES';
  if (call.targetPositions.some(({ precision, profiled }) => profiled && !precision)) return 'PRECISION';
  return null;
}

/** a call that may adapt the guidelines but adapts none is checked before its document is generated */
export function guidelinesAdaptationCheckRequired(call: {
  guidelinesAdaptations: readonly unknown[];
  targetPositions: readonly Pick<TargetPosition, 'adaptsGuidelines'>[];
  type: CallForApplicationsType;
}): boolean {
  return (
    call.type !== 'GENERAL' &&
    call.guidelinesAdaptations.length === 0 &&
    !call.targetPositions.some(({ adaptsGuidelines }) => adaptsGuidelines)
  );
}

/** once published, only an administrator may still change or delete a call */
export function canChange(call: { status: CallForApplicationsStatus }, actor: { isAdmin: boolean }): boolean {
  return call.status === 'UNPUBLISHED' || actor.isAdmin;
}

type Reach = { hasApplications: boolean; status: CallForApplicationsStatus };

/** the magistrats read a published call and apply to it: a withdrawn application counts */
function reachedCandidates(call: Reach): boolean {
  return call.status === 'PUBLISHED' || call.hasApplications;
}

/** the website of the CSM sends applications to a published call only: one it holds stays listed */
export function canListApplications(call: Reach): boolean {
  return reachedCandidates(call);
}

/** magistrats may have read the published call or applied to it: its type stays, even for an administrator */
export function canChangeType(call: Reach): boolean {
  return !reachedCandidates(call);
}

export const TYPE_KEPT = "Le type d'un appel publié ne peut plus être changé";

/** the reason shown beside the disabled type (null when it may still change) */
export function typeChangeRefusalOf(call: Reach): string | null {
  return canChangeType(call) ? null : TYPE_KEPT;
}

export const CALL_WITH_APPLICATIONS_KEPT =
  'Cet appel a déjà reçu des candidatures. Il ne peut plus être supprimé';
export const PUBLISHED_CALL_KEPT = 'Seul un administrateur peut supprimer un appel publié';
export const VALIDATED_DOCUMENT_KEEPS_CALL =
  'Seul un administrateur peut supprimer un appel dont le document est validé ou signé';

type DeletableCall = {
  documentStatus: CallForApplicationsDocumentStatus | null;
  hasApplications: boolean;
  status: CallForApplicationsStatus;
};

/** why the actor may not delete the call (null when they may) */
function deletionErrorOf(call: DeletableCall, actor: { isAdmin: boolean }): Error | null {
  // before the publication rule: an administrator could not delete it either, so the agent learns the real reason
  if (call.hasApplications) return new CallHasApplications();
  if (!canChange(call, actor)) return new PublishedCallLocked();
  // an administrator withdraws any call without applications: a published one leaves the website of the CSM
  if (actor.isAdmin) return null;
  if (call.documentStatus !== null && call.documentStatus !== 'DRAFT') return new ValidatedDocumentLocked();
  return null;
}

type PublishableCall = {
  deadline: DateOnly | null;
  documentStatus: CallForApplicationsDocumentStatus | null;
  publishedOn: DateOnly | null;
  status: CallForApplicationsStatus;
};

export const PUBLICATION_DEADLINE_PASSED =
  "La date limite est dépassée. Retirez la version signée puis changez la date limite pour publier l'appel";

/** its deadline stays locked while the signed version prints it */
export function publicationRefusalOf(call: PublishableCall, today: DateOnly): string | null {
  return call.documentStatus === 'SIGNED' && expiredBeforePublication(call, today)
    ? PUBLICATION_DEADLINE_PASSED
    : null;
}

export function canPublish<T extends PublishableCall>(
  call: T,
  today: DateOnly,
): call is T & { deadline: DateOnly; publishedOn: DateOnly } {
  // a published call has its document published rather than signed
  return (
    call.documentStatus === 'SIGNED' &&
    call.deadline !== null &&
    call.publishedOn !== null &&
    publicationRefusalOf(call, today) === null
  );
}

export function canDelete(call: DeletableCall, actor: { isAdmin: boolean }): boolean {
  return deletionErrorOf(call, actor) === null;
}

export function deletionRefusalOf(call: DeletableCall, actor: { isAdmin: boolean }): string | null {
  const error = deletionErrorOf(call, actor);
  if (error instanceof CallHasApplications) return CALL_WITH_APPLICATIONS_KEPT;
  if (error instanceof PublishedCallLocked) return PUBLISHED_CALL_KEPT;
  if (error instanceof ValidatedDocumentLocked) return VALIDATED_DOCUMENT_KEEPS_CALL;
  return null;
}

/** each juridiction once in a stable order: the order of the ids alone does not change a call */
function uniqueJuridictions(juridictions: readonly string[]): string[] {
  return [...new Set(juridictions)].toSorted();
}

/**
 * A line keeps the id its applications name as long as it stays the same post. A post not profiled appears once in a call:
 * added again it is the same post whatever the id sent. A profiled post repeats: only its id tells it, so a profiled post
 * added again is another post. Another chamber or a post profiled or no longer makes another post and its applications
 * stay on the former one. Only a profiled post keeps a precision
 */
function targetPositionsOf(
  requested: readonly RequestedTargetPosition[],
  previous: readonly TargetPosition[],
  knownProfiledPosts: readonly KnownProfiledPost[],
): { foundProfiledPostIds: string[]; lines: TargetPosition[] } {
  const ids = new Set<string>();
  const picked = requested.map(({ id, ...line }) => {
    const chamber = headsChamber(line.position) ? line.chamber : null;
    const same = previous.find(
      (before) =>
        (!line.profiled || before.id === id) &&
        before.position === line.position &&
        before.chamber === chamber &&
        before.profiled === line.profiled,
    );
    const kept = same && !ids.has(same.id) ? same.id : makeId();
    ids.add(kept);
    const profiledPostId =
      line.profiledPostId === undefined
        ? same?.id === kept
          ? same.profiledPostId
          : null
        : line.profiledPostId;
    return {
      ...line,
      chamber,
      id: kept,
      precision: line.profiled ? line.precision?.trim() || null : null,
      profiledPostId: line.profiled ? profiledPostId : null,
    };
  });
  const lines = withKnownProfiledPosts(picked, knownProfiledPosts);
  if (lines.length === 0) throw new MissingTargetPosition();
  if (lines.some(({ position, profiled }) => profiled && !isProfilable(position)))
    throw new UnprofilablePosition();
  if (lines.some(({ chamber, position }) => headsChamber(position) && !chamber)) throw new ChamberRequired();
  const posts = lines
    .filter(({ profiled }) => !profiled)
    .map(({ chamber, position }) => `${position} ${chamber}`);
  if (new Set(posts).size < posts.length) throw new TargetPositionRepeated();
  ensureDistinctPrecisions(lines);
  const profiledPosts = lines.flatMap(({ profiledPostId }) => (profiledPostId ? [profiledPostId] : []));
  if (new Set(profiledPosts).size < profiledPosts.length) throw new ProfiledPostRepeated();

  return {
    foundProfiledPostIds: profiledPostsFoundByPrecision(picked, lines),
    lines: sortedTargetPositions(lines),
  };
}

/** two profiled posts of a position with the same precision would be one post for a candidate and for the document */
export function ensureDistinctPrecisions(
  lines: readonly Pick<TargetPosition, 'position' | 'precision' | 'profiled'>[],
) {
  const posts = lines
    .filter(({ precision, profiled }) => profiled && precision)
    .map(({ position, precision }) => `${position} ${precisionKeyOf(precision!)}`);
  if (new Set(posts).size < posts.length) throw new PrecisionRepeated();
}

/** the deadline cannot precede the publication and a call keeps only the target of its type (one at least) */
function validated(
  metadata: RequestedMetadata,
  known: KnownJuridictions & KnownProfiledPosts,
  previousPositions: readonly TargetPosition[],
): { foundProfiledPostIds: string[]; metadata: Metadata } {
  const { knownJuridictions, knownProfiledPosts } = known;
  const { deadline, publishedOn } = metadata;
  if (deadline && publishedOn && deadline.toDate() < publishedOn.toDate())
    throw new DeadlineBeforePublication();

  const pick = targetPickOf(metadata.type);
  const { foundProfiledPostIds, lines: targetPositions } =
    pick === 'POSITIONS'
      ? targetPositionsOf(metadata.targetPositions, previousPositions, knownProfiledPosts)
      : { foundProfiledPostIds: [], lines: [] };

  const targetJuridictionTypes =
    pick === 'JURIDICTION_TYPES'
      ? TARGET_JURIDICTION_TYPES.filter((type) => metadata.targetJuridictionTypes.includes(type))
      : [];
  if (pick === 'JURIDICTION_TYPES' && targetJuridictionTypes.length === 0)
    throw new MissingTargetJuridictionType();

  const targetJuridictions = pick === 'JURIDICTIONS' ? uniqueJuridictions(metadata.targetJuridictions) : [];
  if (pick === 'JURIDICTIONS' && targetJuridictions.length === 0) throw new MissingTargetJuridiction();
  if (targetJuridictions.some((juridiction) => !knownJuridictions.get(juridiction)?.targetable))
    throw new UntargetableJuridiction();

  const guidelinesAdaptations = uniqueJuridictions(metadata.guidelinesAdaptations).filter((juridiction) =>
    targetJuridictions.includes(juridiction),
  );
  return {
    foundProfiledPostIds,
    metadata: {
      ...metadata,
      comment: metadata.comment?.trim() || null,
      guidelinesAdaptations,
      targetJuridictions,
      targetJuridictionTypes,
      targetPositions,
    },
  };
}

/** a value filled or emptied (null when it stays the same) */
export function valueChangeOf<T>(
  before: T | null,
  after: T | null,
  same: (a: T, b: T) => boolean,
): CallForApplicationsFieldChange | null {
  if (before === null) return after === null ? null : 'ADDED';
  if (after === null) return 'REMOVED';
  return same(before, after) ? null : 'CHANGED';
}

/** what the agent did to a list: only added or only removed items or both (null when it stays the same) */
function listChangeOf<T>({ added, removed }: AddedAndRemoved<T>): CallForApplicationsFieldChange | null {
  if (added.length === 0) return removed.length === 0 ? null : 'REMOVED';
  return removed.length === 0 ? 'ADDED' : 'CHANGED';
}

const NO_VALUE: ChangedValues = { dateAfter: null, dateBefore: null, typeAfter: null, typeBefore: null };

export type PrecisionChange = { change: CallForApplicationsFieldChange; line: TargetPosition };

/** a post profiled with its precision adds it while a post no longer profiled says nothing of its precision */
export function precisionChangesOf(
  before: readonly TargetPosition[],
  after: readonly TargetPosition[],
): PrecisionChange[] {
  return after
    .filter(({ profiled }) => profiled)
    .flatMap((line) => {
      const previous = before.find(({ id, profiled }) => profiled && id === line.id)?.precision ?? null;
      const change = valueChangeOf(previous, line.precision, (a, b) => a === b);
      return change ? [{ change, line }] : [];
    });
}

/** the lines kept profiled that name another profiled post: their applications follow it */
export function profiledPostChangesOf(
  before: readonly TargetPosition[],
  after: readonly TargetPosition[],
): TargetPosition[] {
  return after.filter(
    (line) =>
      line.profiled &&
      before.some(
        ({ id, profiled, profiledPostId }) =>
          profiled && id === line.id && profiledPostId !== line.profiledPostId,
      ),
  );
}

/** the lines an update added and removed: a line kept keeps its id */
export function linesAddedAndRemoved(
  before: readonly TargetPosition[],
  after: readonly TargetPosition[],
): AddedAndRemoved<TargetPosition> {
  const has = (lines: readonly TargetPosition[], line: TargetPosition) =>
    lines.some(({ id }) => id === line.id);
  return {
    added: after.filter((line) => !has(before, line)),
    removed: before.filter((line) => !has(after, line)),
  };
}

function changedFields(
  before: Metadata,
  after: Metadata,
  targets: {
    adaptations: AddedAndRemoved<string>;
    adaptedPositions: AddedAndRemoved<TargetPosition>;
    juridictions: AddedAndRemoved<string>;
    juridictionTypes: AddedAndRemoved<TargetJuridictionType>;
    positions: AddedAndRemoved<TargetPosition>;
    precisions: readonly PrecisionChange[];
    profiledPosts: readonly TargetPosition[];
  },
): CallForApplicationsChangedField[] {
  const isSame = <T>(a: T, b: T) => a === b;
  const dates = (dateBefore: DateOnly | null, dateAfter: DateOnly | null) => ({
    ...NO_VALUE,
    change: valueChangeOf(dateBefore, dateAfter, (a, b) => a.equals(b)),
    dateAfter,
    dateBefore,
  });
  const changes: Record<
    CallForApplicationsField,
    ChangedValues & { change: CallForApplicationsFieldChange | null }
  > = {
    // the form of the call does not attach files
    ATTACHMENT: { ...NO_VALUE, change: null },
    COMMENT: { ...NO_VALUE, change: valueChangeOf(before.comment, after.comment, isSame) },
    DEADLINE: dates(before.deadline, after.deadline),
    // the form of the call does not edit its document: update adds the text it discards
    DOCUMENT_DATE: { ...NO_VALUE, change: null },
    DOCUMENT_RECIPIENTS: { ...NO_VALUE, change: null },
    DOCUMENT_SIGNATORY: { ...NO_VALUE, change: null },
    DOCUMENT_SIGNED: { ...NO_VALUE, change: null },
    DOCUMENT_TEXT: { ...NO_VALUE, change: null },
    GUIDELINES_ADAPTATION: {
      ...NO_VALUE,
      change: listChangeOf<unknown>({
        added: [...targets.adaptations.added, ...targets.adaptedPositions.added],
        removed: [...targets.adaptations.removed, ...targets.adaptedPositions.removed],
      }),
    },
    POSITION_PRECISION: {
      ...NO_VALUE,
      change: targets.precisions.length > 0 ? 'CHANGED' : null,
    },
    // a post profiled or no longer is another post: the targeted posts tell it since several may share a position
    PROFILED_POSITIONS: { ...NO_VALUE, change: null },
    PROFILED_POST: { ...NO_VALUE, change: targets.profiledPosts.length > 0 ? 'CHANGED' : null },
    PUBLISHED_ON: dates(before.publishedOn, after.publishedOn),
    TARGET_JURIDICTION_TYPES: {
      ...NO_VALUE,
      // the history names no type: it tells only that they changed. A change of type already explains them
      change: before.type === after.type ? listChangeOf(targets.juridictionTypes) && 'CHANGED' : null,
    },
    TARGET_JURIDICTIONS: { ...NO_VALUE, change: listChangeOf(targets.juridictions) },
    TARGET_POSITIONS: { ...NO_VALUE, change: listChangeOf(targets.positions) },
    TYPE: {
      ...NO_VALUE,
      change: valueChangeOf(before.type, after.type, isSame),
      typeAfter: after.type,
      typeBefore: before.type,
    },
  };
  return CALL_FOR_APPLICATIONS_FIELDS.flatMap((field) => {
    const { change, ...values } = changes[field];
    return change ? [{ ...values, change, field }] : [];
  });
}

export class CallForApplicationsCreated {
  constructor(
    readonly authorId: string,
    readonly createdOn: DateOnly,
    readonly foundProfiledPostIds: readonly string[],
    readonly id: string,
    readonly metadata: Metadata,
  ) {}
}

const TEXT_DISCARDED: CallForApplicationsChangedField = {
  ...NO_VALUE,
  change: 'CHANGED',
  field: 'DOCUMENT_TEXT',
};

export type EditedTextFate = 'KEPT' | 'OUTDATED' | 'DISCARDED';

/** a text edited by hand stays as with a notice but not under the template of another type */
function editedTextFateOf(change: {
  isEdited: boolean;
  printed: boolean;
  typeChanged: boolean;
}): EditedTextFate {
  if (!change.isEdited || !change.printed) return 'KEPT';
  return change.typeChanged ? 'DISCARDED' : 'OUTDATED';
}

export function typeChangeDiscardsText(document: { isEdited: boolean } | null): boolean {
  return (
    editedTextFateOf({ isEdited: document?.isEdited === true, printed: true, typeChanged: true }) ===
    'DISCARDED'
  );
}

export class CallForApplicationsUpdated {
  constructor(
    readonly adaptations: AddedAndRemoved<string>,
    readonly adaptedPositions: AddedAndRemoved<TargetPosition>,
    readonly authorId: string,
    /** the juridictions added and removed */
    readonly juridictions: AddedAndRemoved<string>,
    /** its pdf no longer matches the call */
    readonly documentBackToDraft: boolean,
    /** what becomes of its text edited by hand */
    readonly editedText: EditedTextFate,
    readonly fields: readonly CallForApplicationsChangedField[],
    readonly foundProfiledPostIds: readonly string[],
    readonly id: string,
    readonly metadata: Metadata,
    readonly positions: AddedAndRemoved<TargetPosition>,
    readonly precisions: readonly PrecisionChange[],
    /** the lines kept that name another profiled post */
    readonly profiledPosts: readonly TargetPosition[],
    /** the signed version stays online until the next one replaces it */
    readonly signedVersionOutdated: boolean,
  ) {}
}

export class CallForApplicationsDeleted {
  constructor(
    readonly authorId: string,
    readonly id: string,
  ) {}
}

export class CallForApplicationsPublished {
  constructor(
    readonly authorId: string,
    readonly id: string,
  ) {}
}

export type CallForApplicationsEvent =
  | CallForApplicationsCreated
  | CallForApplicationsDeleted
  | CallForApplicationsPublished
  | CallForApplicationsUpdated;

export class CallForApplications {
  readonly #messages: CallForApplicationsEvent[] = [];

  private constructor(
    readonly id: string,
    private readonly status: CallForApplicationsStatus,
    private readonly metadata: Metadata,
    private readonly document: DocumentState | null,
    private readonly hasApplications = false,
  ) {}

  get messages(): readonly CallForApplicationsEvent[] {
    return this.#messages;
  }

  static from(
    props: Metadata & {
      document: DocumentState | null;
      hasApplications: boolean;
      id: string;
      status: CallForApplicationsStatus;
    },
  ): CallForApplications {
    const { document, hasApplications, id, status, ...metadata } = props;
    return new CallForApplications(
      id,
      status,
      {
        ...metadata,
        guidelinesAdaptations: uniqueJuridictions(metadata.guidelinesAdaptations),
        targetJuridictions: uniqueJuridictions(metadata.targetJuridictions),
        targetJuridictionTypes: TARGET_JURIDICTION_TYPES.filter((type) =>
          metadata.targetJuridictionTypes.includes(type),
        ),
        targetPositions: sortedTargetPositions(metadata.targetPositions),
      },
      document,
      hasApplications,
    );
  }

  /** createdOn is the day it is saved in Fondation: the agent does not pick it */
  static create(
    command: RequestedMetadata &
      KnownJuridictions &
      KnownProfiledPosts & { authorId: string; createdOn: DateOnly },
  ): CallForApplications {
    const { authorId, createdOn, knownJuridictions, knownProfiledPosts, ...metadata } = command;
    const valid = validated(metadata, { knownJuridictions, knownProfiledPosts }, []);
    const call = new CallForApplications(makeId(), 'UNPUBLISHED', valid.metadata, null);
    call.#messages.push(
      new CallForApplicationsCreated(authorId, createdOn, valid.foundProfiledPostIds, call.id, call.metadata),
    );

    return call;
  }

  /** every field is replaced: only the ones that changed go to the history (nothing when none did) */
  update(
    command: RequestedMetadata &
      KnownJuridictions &
      KnownProfiledPosts & { actor: { id: string; isAdmin: boolean }; today: DateOnly },
  ): void {
    const { actor, knownJuridictions, knownProfiledPosts, today, ...requested } = command;
    if (!canChange({ status: this.status }, actor)) throw new PublishedCallLocked();
    if (
      requested.type !== this.metadata.type &&
      !canChangeType({ hasApplications: this.hasApplications, status: this.status })
    )
      throw new TypeLocked();

    // a juridiction removed since the call targeted it stays allowed
    const allowed = new Map(
      [...knownJuridictions].map(([id, juridiction]) => [
        id,
        this.metadata.targetJuridictions.includes(id) ? { ...juridiction, targetable: true } : juridiction,
      ]),
    );
    const { foundProfiledPostIds, metadata } = validated(
      requested,
      { knownJuridictions: allowed, knownProfiledPosts },
      this.metadata.targetPositions,
    );
    const missing = documentMetadataRequired({ document: this.document })
      ? documentMetadataMissing(metadata)
      : null;
    if (missing === 'DATES') throw new DocumentDatesRequired();
    ensureStaysOnline(
      { publishedOn: this.metadata.publishedOn, status: this.status },
      metadata.publishedOn,
      today,
    );
    if (missing === 'PRECISION') throw new PrecisionRequired();
    const adaptations = addedAndRemoved(this.metadata.guidelinesAdaptations, metadata.guidelinesAdaptations);
    const adapting = (lines: readonly TargetPosition[]) =>
      lines.filter(({ adaptsGuidelines }) => adaptsGuidelines);
    const adaptedPositions = linesAddedAndRemoved(
      adapting(this.metadata.targetPositions),
      adapting(metadata.targetPositions),
    );
    const juridictions = addedAndRemoved(this.metadata.targetJuridictions, metadata.targetJuridictions);
    const juridictionTypes = addedAndRemoved(
      this.metadata.targetJuridictionTypes,
      metadata.targetJuridictionTypes,
    );
    const positions = linesAddedAndRemoved(this.metadata.targetPositions, metadata.targetPositions);
    const precisions = precisionChangesOf(this.metadata.targetPositions, metadata.targetPositions);
    const profiledPosts = profiledPostChangesOf(this.metadata.targetPositions, metadata.targetPositions);
    const fields = changedFields(this.metadata, metadata, {
      adaptations,
      adaptedPositions,
      juridictions,
      juridictionTypes,
      positions,
      precisions,
      profiledPosts,
    });
    const printed = changesPrinted(metadata.type, fields);
    const typeChanged = fields.some(({ field }) => field === 'TYPE');
    // an unpublished call has its signed version removed first: a published one keeps it online until it is signed again
    if (printed && this.document?.status === 'SIGNED') throw new SignedDocumentLocked();
    const signedVersionOutdated = outdatesSignedVersion(printed, this.document);
    const editedText = editedTextFateOf({ isEdited: this.document?.isEdited === true, printed, typeChanged });
    if (fields.length > 0)
      this.#messages.push(
        new CallForApplicationsUpdated(
          adaptations,
          adaptedPositions,
          actor.id,
          juridictions,
          !!this.document?.isGenerated &&
            ((printed && this.document.status === 'VALIDATED') || signedVersionOutdated),
          editedText,
          editedText === 'DISCARDED' ? [...fields, TEXT_DISCARDED] : fields,
          foundProfiledPostIds,
          this.id,
          metadata,
          positions,
          precisions,
          profiledPosts,
          signedVersionOutdated,
        ),
      );
  }

  /** the dates the user confirmed: the publication date stays editable once the document is signed */
  publish(command: {
    actor: { id: string };
    deadline: DateOnly;
    publishedOn: DateOnly;
    today: DateOnly;
  }): void {
    if (this.status === 'PUBLISHED') throw new CallAlreadyPublished();
    const { deadline, publishedOn } = this.metadata;
    if (!deadline?.equals(command.deadline) || !publishedOn?.equals(command.publishedOn))
      throw new PublicationDatesChanged();
    const call = {
      deadline,
      documentStatus: this.document?.status ?? null,
      publishedOn,
      status: this.status,
    };
    const refusal = publicationRefusalOf(call, command.today);
    if (refusal) throw new PublicationRefused(refusal);
    if (!canPublish(call, command.today)) throw new SignedDocumentRequired();
    this.#messages.push(new CallForApplicationsPublished(command.actor.id, this.id));
  }

  delete(actor: { id: string; isAdmin: boolean }): void {
    const refusal = deletionErrorOf(
      {
        documentStatus: this.document?.status ?? null,
        hasApplications: this.hasApplications,
        status: this.status,
      },
      actor,
    );
    if (refusal) throw refusal;
    this.#messages.push(new CallForApplicationsDeleted(actor.id, this.id));
  }
}
