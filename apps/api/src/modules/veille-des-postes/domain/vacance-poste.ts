import type { DateOnly } from '../../../utils/date-only';

import { COUR_DE_CASSATION_ID } from './cour-de-cassation-fonction';
import { isHeadOfJuridiction, type WatchedPoste } from './poste-alert';

/** in the order of the form */
export const VACANCE_REASONS = [
  'DECHARGE',
  'DECES',
  'REVOCATION_DISCIPLINAIRE',
  'RETRAITE',
  'RADIATION',
  'NOMINATION_TRANSPARENCE_GDS',
  'MUTATION',
  'AUTRE',
] as const;
export type VacanceReason = (typeof VACANCE_REASONS)[number];

/** shown whole in the side panel and on hover in the tables */
export const REASON_DETAIL_MAX_LENGTH = 300;

const REASON_LABELS: Record<VacanceReason, string> = {
  AUTRE: 'Autre',
  DECES: 'Décès',
  DECHARGE: 'Décharge',
  MUTATION: 'Mutation',
  NOMINATION_TRANSPARENCE_GDS: 'Nomination transparence GDS',
  RADIATION: 'Radiation',
  RETRAITE: 'Retraite',
  REVOCATION_DISCIPLINAIRE: 'Révocation disciplinaire',
};

export function vacanceReasonOf(id: VacanceReason): { id: VacanceReason; label: string } {
  return { id, label: REASON_LABELS[id] };
}

/** only "other" says nothing by itself */
export function isDetailRequired(reason: VacanceReason): boolean {
  return reason === 'AUTRE';
}

export function vacanceReasons(): { detailRequired: boolean; id: VacanceReason; label: string }[] {
  return VACANCE_REASONS.map((id) => ({ ...vacanceReasonOf(id), detailRequired: isDetailRequired(id) }));
}

export const WITHDRAWAL_EFFECTS = ['STATUS_RECOMPUTED', 'JURIDICTION_VACATED', 'MAGISTRAT_REMOVED'] as const;
export type WithdrawalEffect = (typeof WITHDRAWAL_EFFECTS)[number];

/**
 * what the withdrawal of a vacance does to its row. Without it a magistrat who left is no longer shown: their
 * juridiction stays with its comment, while a magistrat of the Cour de cassation goes with theirs, which
 * hasCommentLapsed lets go
 */
export function withdrawalEffectOf(poste: {
  magistratTenure: 'CURRENT' | 'FORMER';
  watched: WatchedPoste;
}): WithdrawalEffect {
  if (poste.magistratTenure === 'CURRENT') return 'STATUS_RECOMPUTED';

  return isHeadOfJuridiction(poste.watched) ? 'JURIDICTION_VACATED' : 'MAGISTRAT_REMOVED';
}

export type DeclaredVacance = {
  /**
   * the active magistrats LOLFI puts at the head of the juridiction today, two of them during a handover. The premier
   * président heads the Cour de cassation
   */
  activeHeadIds: readonly string[];
  juridictionId: string;
  magistratId: string;
  posteId: number;
  startDate: DateOnly;
  /** null once no table lists the poste: its juridiction is removed or it changed function */
  watched: WatchedPoste | null;
};

/**
 * a declared vacance outlives the departure of its magistrat. The one of a head goes once another magistrat heads
 * the juridiction, on whichever of its fonctions: a tribunal has one per grade. The other magistrats of the Cour de
 * cassation share their fonctions and LOLFI does not tell who replaces whom: theirs stays until it is withdrawn
 */
export function hasLapsed({ activeHeadIds, magistratId, watched }: DeclaredVacance): boolean {
  if (!watched) return true;

  const hasOneMagistrat = isHeadOfJuridiction(watched) || watched === 'PREMIER_PRESIDENT';
  return hasOneMagistrat && activeHeadIds.length > 0 && !activeHeadIds.includes(magistratId);
}

/** the vacances the table of the Cour de cassation shows: it has one row per magistrat and poste */
export function courDeCassationVacancesOf(vacances: readonly DeclaredVacance[]): DeclaredVacance[] {
  return vacances.filter((vacance) => vacance.juridictionId === COUR_DE_CASSATION_ID && !hasLapsed(vacance));
}

/**
 * the vacances the other tables can show, which have one row per juridiction: the latest of each head in poste or, on a
 * juridiction without one, the latest its former heads left
 */
export function juridictionVacancesOf(vacances: readonly DeclaredVacance[]): DeclaredVacance[] {
  const latest = new Map<string, DeclaredVacance>();
  for (const vacance of vacances) {
    const { activeHeadIds, juridictionId, magistratId, startDate } = vacance;
    if (juridictionId === COUR_DE_CASSATION_ID || hasLapsed(vacance)) continue;

    const key = activeHeadIds.length > 0 ? `${juridictionId} ${magistratId}` : juridictionId;
    const other = latest.get(key);
    if (!other || startDate.isAfter(other.startDate)) latest.set(key, vacance);
  }
  return [...latest.values()];
}

export class MissingReasonDetail extends Error {}
export class NoDeclaredVacance extends Error {}
export class UnknownVacanceAttachment extends Error {}

export class VacancePosteAttachmentRemoved {
  constructor(
    readonly fileId: string,
    readonly magistratId: string,
    readonly posteId: number,
  ) {}
}

export class VacancePosteAttachmentRenamed {
  constructor(
    readonly fileId: string,
    readonly name: string,
  ) {}
}

export class VacancePosteDeclared {
  constructor(
    readonly authorId: string,
    readonly fileIds: readonly string[],
    readonly magistratId: string,
    readonly posteId: number,
    readonly reason: VacanceReason,
    readonly reasonDetail: string | null,
    readonly startDate: DateOnly,
  ) {}
}

export class VacancePosteWithdrawn {
  constructor(
    readonly magistratId: string,
    readonly posteId: number,
  ) {}
}

export type VacancePosteEvent =
  | VacancePosteAttachmentRemoved
  | VacancePosteAttachmentRenamed
  | VacancePosteDeclared
  | VacancePosteWithdrawn;

export class VacancePoste {
  readonly #messages: VacancePosteEvent[] = [];

  private constructor(
    readonly magistratId: string,
    readonly posteId: number,
    /** null while no vacance is declared */
    private readonly attachmentIds: readonly string[] | null,
  ) {}

  get messages(): readonly VacancePosteEvent[] {
    return this.#messages;
  }

  static from(props: {
    attachmentIds: readonly string[] | null;
    magistratId: string;
    posteId: number;
  }): VacancePoste {
    return new VacancePoste(props.magistratId, props.posteId, props.attachmentIds);
  }

  /** declaring again replaces the reason and the date: the attachments add up */
  declare(command: {
    authorId: string;
    fileIds: readonly string[];
    reason: VacanceReason;
    reasonDetail: string | null;
    startDate: DateOnly;
  }): void {
    const reasonDetail = command.reasonDetail?.trim() || null;
    if (isDetailRequired(command.reason) && !reasonDetail) throw new MissingReasonDetail();

    this.#messages.push(
      new VacancePosteDeclared(
        command.authorId,
        command.fileIds,
        this.magistratId,
        this.posteId,
        command.reason,
        isDetailRequired(command.reason) ? reasonDetail : null,
        command.startDate,
      ),
    );
  }

  removeAttachment(fileId: string): void {
    this.#assertAttached(fileId);
    this.#messages.push(new VacancePosteAttachmentRemoved(fileId, this.magistratId, this.posteId));
  }

  renameAttachment(fileId: string, name: string): void {
    this.#assertAttached(fileId);
    this.#messages.push(new VacancePosteAttachmentRenamed(fileId, name));
  }

  withdraw(): void {
    if (!this.attachmentIds) throw new NoDeclaredVacance();
    this.#messages.push(new VacancePosteWithdrawn(this.magistratId, this.posteId));
  }

  #assertAttached(fileId: string): void {
    if (!this.attachmentIds?.includes(fileId)) throw new UnknownVacanceAttachment();
  }
}
