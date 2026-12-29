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

import type { AppelACandidaturesDocumentStatus } from './appel-a-candidatures-document';
import { expiredBeforePublication, isVisibleToCandidates } from './appel-a-candidatures-period';
import {
  generalAppelHeadOfJuridictionTitlesOf,
  headOfJuridictionTitlesOf,
} from './appel-a-candidatures-posts';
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

export const APPEL_A_CANDIDATURES_TYPES = ['GENERAL', 'SPECIFIC', 'CCASS'] as const;
export type AppelACandidaturesType = (typeof APPEL_A_CANDIDATURES_TYPES)[number];

export const APPEL_A_CANDIDATURES_STATUSES = ['UNPUBLISHED', 'PUBLISHED'] as const;
export type AppelACandidaturesStatus = (typeof APPEL_A_CANDIDATURES_STATUSES)[number];

const TYPE_LABELS: Record<AppelACandidaturesType, string> = {
  CCASS: 'Cour de cassation',
  GENERAL: 'Général',
  SPECIFIC: 'Spécifique',
};

/** what each type of appel targets: a general appel targets the head of every juridiction of the types it picks */
const TYPE_SCOPES: Record<AppelACandidaturesType, string> = {
  CCASS: 'Vise les postes de la Cour de cassation choisis',
  GENERAL: "Vise la présidence de toutes les cours d'appel, de tous les tribunaux judiciaires ou des deux",
  SPECIFIC: 'Vise la présidence des juridictions choisies',
};

/** what the agent picks as the target of an appel */
export const TARGET_PICKS = ['JURIDICTION_TYPES', 'JURIDICTIONS', 'POSITIONS'] as const;
export type TargetPick = (typeof TARGET_PICKS)[number];

const TYPE_TARGET_PICKS: Record<AppelACandidaturesType, TargetPick> = {
  CCASS: 'POSITIONS',
  GENERAL: 'JURIDICTION_TYPES',
  SPECIFIC: 'JURIDICTIONS',
};

export function targetPickOf(type: AppelACandidaturesType): TargetPick {
  return TYPE_TARGET_PICKS[type];
}

/** a specific appel targets the head of a cour d'appel or of a tribunal judiciaire, a general appel of all those of a type */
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

/** the type of a juridiction that a specific appel may target (any other juridiction counts as a tribunal judiciaire) */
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

const TYPES_IN_SENTENCE: Record<AppelACandidaturesType, string> = {
  CCASS: 'de la Cour de cassation',
  GENERAL: 'général',
  SPECIFIC: 'spécifique',
};

/** the type after "l'appel à candidatures" in a sentence */
export function appelACandidaturesTypeInSentenceOf(type: AppelACandidaturesType): string {
  return TYPES_IN_SENTENCE[type];
}

export function appelACandidaturesHeadingOf(type: AppelACandidaturesType): string {
  return `Appel à candidatures ${TYPES_IN_SENTENCE[type]}`;
}

const parisTime = new Intl.DateTimeFormat('fr', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
});

/** an appel has no name of its own: the action log tells two appels apart by the time of their creation */
export function appelACandidaturesLogLabelOf(appel: {
  createdAt: Date;
  type: AppelACandidaturesType;
}): string {
  return `${appelACandidaturesHeadingOf(appel.type)} ${creationOf(appel.createdAt)}`;
}

/** its history outlives it, but not its type */
export function deletedAppelACandidaturesLogLabelOf(appel: { createdAt: Date }): string {
  return `Appel à candidatures ${creationOf(appel.createdAt)} (supprimé)`;
}

function creationOf(createdAt: Date): string {
  return `créé le ${frenchDate(DateOnly.fromInstantInParis(createdAt))} à ${parisTime.format(createdAt)}`;
}

/** the positions an appel targets as its page names them: "Premier président de cour d'appel et président de tribunal judiciaire" */
export function appelACandidaturesTitleOf(appel: {
  juridictions: readonly { typeJur: string }[];
  targetJuridictionTypes: readonly TargetJuridictionType[];
  targetPositions: readonly Pick<TargetPosition, 'position'>[];
  type: AppelACandidaturesType;
}): string {
  const titles = {
    JURIDICTIONS: headOfJuridictionTitlesOf(appel.juridictions),
    JURIDICTION_TYPES: generalAppelHeadOfJuridictionTitlesOf(appel.targetJuridictionTypes),
    POSITIONS: sortedByHierarchy(appel.targetPositions.map(({ position }) => position)).map(
      (position) => COUR_DE_CASSATION_POSITION_TITLES[position].man,
    ),
  }[targetPickOf(appel.type)];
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

export function targetLabelOf(appel: {
  targetJuridictions: readonly { label: string }[];
  targetJuridictionTypes: readonly TargetJuridictionType[];
  targetPositions: readonly Pick<TargetPosition, 'chamber' | 'position' | 'profiled'>[];
  type: AppelACandidaturesType;
}) {
  switch (targetPickOf(appel.type)) {
    case 'JURIDICTION_TYPES':
      return juridictionTypesLabelOf(appel.targetJuridictionTypes);
    case 'JURIDICTIONS':
      return shortList(appel.targetJuridictions.map(({ label }) => label));
    case 'POSITIONS':
      return shortList(sortedTargetPositions(appel.targetPositions).map(targetPositionLabelOf));
  }
}

const STATUS_LABELS: Record<AppelACandidaturesStatus, string> = {
  PUBLISHED: 'Publié',
  UNPUBLISHED: 'Non publié',
};

export const APPEL_A_CANDIDATURES_ACTIONS = [
  'CREATED',
  'UPDATED',
  'DELETED',
  'DOCUMENT_GENERATED',
  'DOCUMENT_UPDATED',
  'DOCUMENT_VALIDATED',
  'DOCUMENT_DELETED',
  'PUBLISHED',
] as const;
export type AppelACandidaturesAction = (typeof APPEL_A_CANDIDATURES_ACTIONS)[number];

/** in the order of the form: the history lists them so */
export const APPEL_A_CANDIDATURES_FIELDS = [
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
export type AppelACandidaturesField = (typeof APPEL_A_CANDIDATURES_FIELDS)[number];

/** every template opens on its recipients and ends on the deadline then the date and the signatory */
const LETTER_FIELDS: readonly AppelACandidaturesField[] = [
  'TYPE',
  'DOCUMENT_RECIPIENTS',
  'DEADLINE',
  'DOCUMENT_DATE',
  'DOCUMENT_SIGNATORY',
];

/**
 * what the template of each type prints: from the appel a change of one outdates a text rewritten by hand and sends a
 * validated document back to draft while from the document it generates the text again
 */
const PRINTED_FIELDS: Record<AppelACandidaturesType, readonly AppelACandidaturesField[]> = {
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

export function printedFieldsOf(type: AppelACandidaturesType): readonly AppelACandidaturesField[] {
  return PRINTED_FIELDS[type];
}

export function changesPrinted(
  type: AppelACandidaturesType,
  fields: readonly { field: AppelACandidaturesField }[],
): boolean {
  return fields.some(({ field }) => PRINTED_FIELDS[type].includes(field));
}

/** the website of the CSM keeps the signed version of a published document until the next one */
export function outdatesSignedVersion(
  printed: boolean,
  document: { status: AppelACandidaturesDocumentStatus } | null,
): boolean {
  return printed && document?.status === 'PUBLISHED';
}

/** what an update did to a field: the ones changed before this distinction read as CHANGED */
export const APPEL_A_CANDIDATURES_FIELD_CHANGES = ['ADDED', 'CHANGED', 'REMOVED'] as const;
export type AppelACandidaturesFieldChange = (typeof APPEL_A_CANDIDATURES_FIELD_CHANGES)[number];

/** the dates or the types before and after a change (none for the other fields) */
type ChangedValues = {
  dateAfter: DateOnly | null;
  dateBefore: DateOnly | null;
  typeAfter: AppelACandidaturesType | null;
  typeBefore: AppelACandidaturesType | null;
};

/** a field an update changed as the journal keeps it */
export type AppelACandidaturesChangedField = ChangedValues & {
  change: AppelACandidaturesFieldChange;
  field: AppelACandidaturesField;
};

/** the items of a list that an update added and removed */
export type AddedAndRemoved<T> = { added: readonly T[]; removed: readonly T[] };

export function addedAndRemoved<T>(before: readonly T[], after: readonly T[]): AddedAndRemoved<T> {
  return {
    added: after.filter((item) => !before.includes(item)),
    removed: before.filter((item) => !after.includes(item)),
  };
}

export function appelACandidaturesTypeOf(id: AppelACandidaturesType) {
  return { id, label: TYPE_LABELS[id] };
}

export function appelACandidaturesTypeOptionOf(id: AppelACandidaturesType) {
  return { scope: TYPE_SCOPES[id], targetPick: targetPickOf(id), type: appelACandidaturesTypeOf(id) };
}

export function appelACandidaturesStatusOf(id: AppelACandidaturesStatus) {
  return { id, label: STATUS_LABELS[id] };
}

export class AppelAlreadyPublished extends Error {}
/** a withdrawn candidature counts: the appel stays the trace of what the magistrats applied to */
export class AppelHasCandidatures extends Error {}
export class DeadlineBeforePublication extends Error {}
/** the document of an appel prints both its dates */
export class DocumentDatesRequired extends Error {}
/** two profiled posts of a position carry the same precision */
export class PrecisionRepeated extends Error {}
export class ProfiledPostRepeated extends Error {}
/** a profiled post that does not exist or belongs to another position */
export class UnknownProfiledPost extends Error {}
/** the document of an appel prints the precision of each profiled position */
export class PrecisionRequired extends Error {}
export class MissingTargetJuridiction extends Error {}
export class MissingTargetJuridictionType extends Error {}
export class MissingTargetPosition extends Error {}
export class ChamberRequired extends Error {}
/** the first president, a chamber or a post not profiled of a position appears once */
export class TargetPositionRepeated extends Error {}
export class OnlineAppelPostponed extends Error {}
export class PublicationDatesChanged extends Error {}
/** carries the refusal the appel shows: the mutation tells what the query told */
export class PublicationRefused extends Error {
  constructor(readonly refusal: string) {
    super();
  }
}
export class PublishedAppelLocked extends Error {}
export class SignedDocumentLocked extends Error {}
export class SignedDocumentRequired extends Error {}
export class TypeLocked extends Error {}
export class UnprofilablePosition extends Error {}
export class UntargetableJuridiction extends Error {}
export class ValidatedDocumentLocked extends Error {}

/** an appel signed without a generated document has a status but neither text nor pdf of its own */
type DocumentState = { isEdited: boolean; isGenerated: boolean; status: AppelACandidaturesDocumentStatus };

type Metadata = {
  comment: string | null;
  deadline: DateOnly | null;
  /** the targeted juridictions for which a specific appel waives the time on the current post the management guidelines ask */
  guidelinesAdaptations: readonly string[];
  publishedOn: DateOnly | null;
  /** the ids of the juridictions in the referential */
  targetJuridictions: readonly string[];
  /** the types of juridictions whose heads a general appel targets */
  targetJuridictionTypes: readonly TargetJuridictionType[];
  targetPositions: readonly TargetPosition[];
  type: AppelACandidaturesType;
};

type RequestedMetadata = Omit<Metadata, 'targetPositions'> & {
  targetPositions: readonly RequestedTargetPosition[];
};

/** a juridiction of the referential with its type and whether an appel may target it now */
export type KnownJuridiction = { targetable: boolean; type: TargetJuridictionType };

/** the juridictions of the referential among those requested (a juridiction of another type is left out) */
type KnownJuridictions = { knownJuridictions: ReadonlyMap<string, KnownJuridiction> };

export function publicationOf<Change extends { action: AppelACandidaturesAction }>(
  changesLatestFirst: readonly Change[],
): Change | null {
  return changesLatestFirst.find(({ action }) => action === 'PUBLISHED') ?? null;
}

/** candidates already reading the appel would lose it from the website of the CSM until its new publication date */
export function ensureStaysOnline(
  appel: { publishedOn: DateOnly | null; status: AppelACandidaturesStatus },
  publishedOn: DateOnly | null,
  today: DateOnly,
): void {
  if (isVisibleToCandidates(appel, today) && !isVisibleToCandidates({ ...appel, publishedOn }, today))
    throw new OnlineAppelPostponed();
}

/** a published appel is already read by the magistrats */
export function changeNeedsConfirmation(appel: { status: AppelACandidaturesStatus }): boolean {
  return appel.status === 'PUBLISHED';
}

/** a document prints the dates of its appel and the precision of each profiled position */
export function documentMetadataRequired(appel: { document: Pick<DocumentState, 'status'> | null }): boolean {
  return appel.document !== null;
}

export type DocumentMetadata = {
  deadline: DateOnly | null;
  publishedOn: DateOnly | null;
  targetPositions: readonly Pick<TargetPosition, 'precision' | 'profiled'>[];
};

/** what an appel lacks for a document to print it: the dates first */
export function documentMetadataMissing(appel: DocumentMetadata): 'DATES' | 'PRECISION' | null {
  if (!appel.deadline || !appel.publishedOn) return 'DATES';
  if (appel.targetPositions.some(({ precision, profiled }) => profiled && !precision)) return 'PRECISION';
  return null;
}

/** an appel that may adapt the guidelines but adapts none is checked before its document is generated */
export function guidelinesAdaptationCheckRequired(appel: {
  guidelinesAdaptations: readonly unknown[];
  targetPositions: readonly Pick<TargetPosition, 'adaptsGuidelines'>[];
  type: AppelACandidaturesType;
}): boolean {
  return (
    appel.type !== 'GENERAL' &&
    appel.guidelinesAdaptations.length === 0 &&
    !appel.targetPositions.some(({ adaptsGuidelines }) => adaptsGuidelines)
  );
}

/** once published, only an administrator may still change or delete an appel */
export function canChange(appel: { status: AppelACandidaturesStatus }, actor: { isAdmin: boolean }): boolean {
  return appel.status === 'UNPUBLISHED' || actor.isAdmin;
}

type Reach = { hasCandidatures: boolean; status: AppelACandidaturesStatus };

/** the magistrats read a published appel and apply to it: a withdrawn candidature counts */
function reachedCandidates(appel: Reach): boolean {
  return appel.status === 'PUBLISHED' || appel.hasCandidatures;
}

/** the website of the CSM sends candidatures to a published appel only: one it holds stays listed */
export function canListCandidatures(appel: Reach): boolean {
  return reachedCandidates(appel);
}

/** magistrats may have read the published appel or applied to it: its type stays, even for an administrator */
export function canChangeType(appel: Reach): boolean {
  return !reachedCandidates(appel);
}

export const TYPE_KEPT = "Le type d'un appel publié ne peut plus être changé";

/** the reason shown beside the disabled type (null when it may still change) */
export function typeChangeRefusalOf(appel: Reach): string | null {
  return canChangeType(appel) ? null : TYPE_KEPT;
}

export const APPEL_WITH_CANDIDATURES_KEPT =
  'Cet appel a déjà reçu des candidatures. Il ne peut plus être supprimé';
export const PUBLISHED_APPEL_KEPT = 'Seul un administrateur peut supprimer un appel publié';
export const VALIDATED_DOCUMENT_KEEPS_APPEL =
  'Seul un administrateur peut supprimer un appel dont le document est validé ou signé';

type DeletableAppel = {
  documentStatus: AppelACandidaturesDocumentStatus | null;
  hasCandidatures: boolean;
  status: AppelACandidaturesStatus;
};

/** why the actor may not delete the appel (null when they may) */
function deletionErrorOf(appel: DeletableAppel, actor: { isAdmin: boolean }): Error | null {
  // before the publication rule: an administrator could not delete it either, so the agent learns the real reason
  if (appel.hasCandidatures) return new AppelHasCandidatures();
  if (!canChange(appel, actor)) return new PublishedAppelLocked();
  // an administrator withdraws any appel without candidatures: a published one leaves the website of the CSM
  if (actor.isAdmin) return null;
  if (appel.documentStatus !== null && appel.documentStatus !== 'DRAFT') return new ValidatedDocumentLocked();
  return null;
}

type PublishableAppel = {
  deadline: DateOnly | null;
  documentStatus: AppelACandidaturesDocumentStatus | null;
  publishedOn: DateOnly | null;
  status: AppelACandidaturesStatus;
};

export const PUBLICATION_DEADLINE_PASSED =
  "La date limite est dépassée. Retirez la version signée puis changez la date limite pour publier l'appel";

/** its deadline stays locked while the signed version prints it */
export function publicationRefusalOf(appel: PublishableAppel, today: DateOnly): string | null {
  return appel.documentStatus === 'SIGNED' && expiredBeforePublication(appel, today)
    ? PUBLICATION_DEADLINE_PASSED
    : null;
}

export function canPublish<T extends PublishableAppel>(
  appel: T,
  today: DateOnly,
): appel is T & { deadline: DateOnly; publishedOn: DateOnly } {
  // a published appel has its document published rather than signed
  return (
    appel.documentStatus === 'SIGNED' &&
    appel.deadline !== null &&
    appel.publishedOn !== null &&
    publicationRefusalOf(appel, today) === null
  );
}

export function canDelete(appel: DeletableAppel, actor: { isAdmin: boolean }): boolean {
  return deletionErrorOf(appel, actor) === null;
}

export function deletionRefusalOf(appel: DeletableAppel, actor: { isAdmin: boolean }): string | null {
  const error = deletionErrorOf(appel, actor);
  if (error instanceof AppelHasCandidatures) return APPEL_WITH_CANDIDATURES_KEPT;
  if (error instanceof PublishedAppelLocked) return PUBLISHED_APPEL_KEPT;
  if (error instanceof ValidatedDocumentLocked) return VALIDATED_DOCUMENT_KEEPS_APPEL;
  return null;
}

/** each juridiction once in a stable order: the order of the ids alone does not change an appel */
function uniqueJuridictions(juridictions: readonly string[]): string[] {
  return [...new Set(juridictions)].toSorted();
}

/**
 * A line keeps the id its candidatures name as long as it stays the same post. A post not profiled appears once in an appel:
 * added again it is the same post whatever the id sent. A profiled post repeats: only its id tells it, so a profiled post
 * added again is another post. Another chamber or a post profiled or no longer makes another post and its candidatures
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

/** the deadline cannot precede the publication and an appel keeps only the target of its type (one at least) */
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
): AppelACandidaturesFieldChange | null {
  if (before === null) return after === null ? null : 'ADDED';
  if (after === null) return 'REMOVED';
  return same(before, after) ? null : 'CHANGED';
}

/** what the agent did to a list: only added or only removed items or both (null when it stays the same) */
function listChangeOf<T>({ added, removed }: AddedAndRemoved<T>): AppelACandidaturesFieldChange | null {
  if (added.length === 0) return removed.length === 0 ? null : 'REMOVED';
  return removed.length === 0 ? 'ADDED' : 'CHANGED';
}

const NO_VALUE: ChangedValues = { dateAfter: null, dateBefore: null, typeAfter: null, typeBefore: null };

export type PrecisionChange = { change: AppelACandidaturesFieldChange; line: TargetPosition };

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

/** the lines kept profiled that name another profiled post: their candidatures follow it */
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
): AppelACandidaturesChangedField[] {
  const isSame = <T>(a: T, b: T) => a === b;
  const dates = (dateBefore: DateOnly | null, dateAfter: DateOnly | null) => ({
    ...NO_VALUE,
    change: valueChangeOf(dateBefore, dateAfter, (a, b) => a.equals(b)),
    dateAfter,
    dateBefore,
  });
  const changes: Record<
    AppelACandidaturesField,
    ChangedValues & { change: AppelACandidaturesFieldChange | null }
  > = {
    // the form of the appel does not attach files
    ATTACHMENT: { ...NO_VALUE, change: null },
    COMMENT: { ...NO_VALUE, change: valueChangeOf(before.comment, after.comment, isSame) },
    DEADLINE: dates(before.deadline, after.deadline),
    // the form of the appel does not edit its document: update adds the text it discards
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
  return APPEL_A_CANDIDATURES_FIELDS.flatMap((field) => {
    const { change, ...values } = changes[field];
    return change ? [{ ...values, change, field }] : [];
  });
}

export class AppelACandidaturesCreated {
  constructor(
    readonly authorId: string,
    readonly createdOn: DateOnly,
    readonly foundProfiledPostIds: readonly string[],
    readonly id: string,
    readonly metadata: Metadata,
  ) {}
}

const TEXT_DISCARDED: AppelACandidaturesChangedField = {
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

export class AppelACandidaturesUpdated {
  constructor(
    readonly adaptations: AddedAndRemoved<string>,
    readonly adaptedPositions: AddedAndRemoved<TargetPosition>,
    readonly authorId: string,
    /** the juridictions added and removed */
    readonly juridictions: AddedAndRemoved<string>,
    /** its pdf no longer matches the appel */
    readonly documentBackToDraft: boolean,
    /** what becomes of its text edited by hand */
    readonly editedText: EditedTextFate,
    readonly fields: readonly AppelACandidaturesChangedField[],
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

export class AppelACandidaturesDeleted {
  constructor(
    readonly authorId: string,
    readonly id: string,
  ) {}
}

export class AppelACandidaturesPublished {
  constructor(
    readonly authorId: string,
    readonly id: string,
  ) {}
}

export type AppelACandidaturesEvent =
  | AppelACandidaturesCreated
  | AppelACandidaturesDeleted
  | AppelACandidaturesPublished
  | AppelACandidaturesUpdated;

export class AppelACandidatures {
  readonly #messages: AppelACandidaturesEvent[] = [];

  private constructor(
    readonly id: string,
    private readonly status: AppelACandidaturesStatus,
    private readonly metadata: Metadata,
    private readonly document: DocumentState | null,
    private readonly hasCandidatures = false,
  ) {}

  get messages(): readonly AppelACandidaturesEvent[] {
    return this.#messages;
  }

  static from(
    props: Metadata & {
      document: DocumentState | null;
      hasCandidatures: boolean;
      id: string;
      status: AppelACandidaturesStatus;
    },
  ): AppelACandidatures {
    const { document, hasCandidatures, id, status, ...metadata } = props;
    return new AppelACandidatures(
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
      hasCandidatures,
    );
  }

  /** createdOn is the day it is saved in Fondation: the agent does not pick it */
  static create(
    command: RequestedMetadata &
      KnownJuridictions &
      KnownProfiledPosts & { authorId: string; createdOn: DateOnly },
  ): AppelACandidatures {
    const { authorId, createdOn, knownJuridictions, knownProfiledPosts, ...metadata } = command;
    const valid = validated(metadata, { knownJuridictions, knownProfiledPosts }, []);
    const appel = new AppelACandidatures(makeId(), 'UNPUBLISHED', valid.metadata, null);
    appel.#messages.push(
      new AppelACandidaturesCreated(
        authorId,
        createdOn,
        valid.foundProfiledPostIds,
        appel.id,
        appel.metadata,
      ),
    );

    return appel;
  }

  /** every field is replaced: only the ones that changed go to the history (nothing when none did) */
  update(
    command: RequestedMetadata &
      KnownJuridictions &
      KnownProfiledPosts & { actor: { id: string; isAdmin: boolean }; today: DateOnly },
  ): void {
    const { actor, knownJuridictions, knownProfiledPosts, today, ...requested } = command;
    if (!canChange({ status: this.status }, actor)) throw new PublishedAppelLocked();
    if (
      requested.type !== this.metadata.type &&
      !canChangeType({ hasCandidatures: this.hasCandidatures, status: this.status })
    )
      throw new TypeLocked();

    // a juridiction removed since the appel targeted it stays allowed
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
    // an unpublished appel has its signed version removed first: a published one keeps it online until it is signed again
    if (printed && this.document?.status === 'SIGNED') throw new SignedDocumentLocked();
    const signedVersionOutdated = outdatesSignedVersion(printed, this.document);
    const editedText = editedTextFateOf({ isEdited: this.document?.isEdited === true, printed, typeChanged });
    if (fields.length > 0)
      this.#messages.push(
        new AppelACandidaturesUpdated(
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
    if (this.status === 'PUBLISHED') throw new AppelAlreadyPublished();
    const { deadline, publishedOn } = this.metadata;
    if (!deadline?.equals(command.deadline) || !publishedOn?.equals(command.publishedOn))
      throw new PublicationDatesChanged();
    const appel = {
      deadline,
      documentStatus: this.document?.status ?? null,
      publishedOn,
      status: this.status,
    };
    const refusal = publicationRefusalOf(appel, command.today);
    if (refusal) throw new PublicationRefused(refusal);
    if (!canPublish(appel, command.today)) throw new SignedDocumentRequired();
    this.#messages.push(new AppelACandidaturesPublished(command.actor.id, this.id));
  }

  delete(actor: { id: string; isAdmin: boolean }): void {
    const refusal = deletionErrorOf(
      {
        documentStatus: this.document?.status ?? null,
        hasCandidatures: this.hasCandidatures,
        status: this.status,
      },
      actor,
    );
    if (refusal) throw refusal;
    this.#messages.push(new AppelACandidaturesDeleted(actor.id, this.id));
  }
}
