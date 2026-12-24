import type { DateOnly } from '../../../utils/date-only';

import { COURT_OF_CASSATION_ID } from './court-of-cassation-position';
import { isHeadOfCourt, type WatchedPosition } from './position-alert';

/** in the order of the form */
export const VACANCY_REASONS = [
  'DISCHARGE',
  'DEATH',
  'DISCIPLINARY_DISMISSAL',
  'RETIREMENT',
  'STRIKING_OFF',
  'TRANSPARENCE_GDS_NOMINATION',
  'TRANSFER',
  'OTHER',
] as const;
export type VacancyReason = (typeof VACANCY_REASONS)[number];

/** shown whole in the side panel and on hover in the tables */
export const REASON_DETAIL_MAX_LENGTH = 300;

const REASON_LABELS: Record<VacancyReason, string> = {
  DEATH: 'Décès',
  DISCHARGE: 'Décharge',
  DISCIPLINARY_DISMISSAL: 'Révocation disciplinaire',
  OTHER: 'Autre',
  RETIREMENT: 'Retraite',
  STRIKING_OFF: 'Radiation',
  TRANSFER: 'Mutation',
  TRANSPARENCE_GDS_NOMINATION: 'Nomination transparence GDS',
};

export function vacancyReasonOf(id: VacancyReason): { id: VacancyReason; label: string } {
  return { id, label: REASON_LABELS[id] };
}

/** only "other" says nothing by itself */
export function isDetailRequired(reason: VacancyReason): boolean {
  return reason === 'OTHER';
}

export function vacancyReasons(): { detailRequired: boolean; id: VacancyReason; label: string }[] {
  return VACANCY_REASONS.map((id) => ({ ...vacancyReasonOf(id), detailRequired: isDetailRequired(id) }));
}

export const WITHDRAWAL_EFFECTS = ['STATUS_RECOMPUTED', 'COURT_VACATED', 'HOLDER_REMOVED'] as const;
export type WithdrawalEffect = (typeof WITHDRAWAL_EFFECTS)[number];

/**
 * what the withdrawal of a vacancy does to its row. Without it a magistrat who left is no longer shown: their court
 * stays with its comment, while a holder of the Cour de cassation goes with theirs, which hasCommentLapsed lets go
 */
export function withdrawalEffectOf(position: {
  holderStatus: 'CURRENT' | 'FORMER';
  watched: WatchedPosition;
}): WithdrawalEffect {
  if (position.holderStatus === 'CURRENT') return 'STATUS_RECOMPUTED';

  return isHeadOfCourt(position.watched) ? 'COURT_VACATED' : 'HOLDER_REMOVED';
}

export type DeclaredVacancy = {
  /**
   * the active magistrats LOLFI puts at the head of the court today, two of them during a handover. The first
   * president heads the Cour de cassation
   */
  activeHeadIds: readonly string[];
  courtId: string;
  magistratId: string;
  positionId: number;
  startDate: DateOnly;
  /** null once no table lists the position: its court is removed or it changed function */
  watched: WatchedPosition | null;
};

/**
 * a declared vacancy outlives the departure of its magistrat. The one of a head goes once another magistrat heads
 * the court, on whichever of its positions: a tribunal has one per grade. The other holders of the Cour de
 * cassation share their positions and LOLFI does not tell who replaces whom: theirs stays until it is withdrawn
 */
export function hasLapsed({ activeHeadIds, magistratId, watched }: DeclaredVacancy): boolean {
  if (!watched) return true;

  const hasOneHolder = isHeadOfCourt(watched) || watched === 'FIRST_PRESIDENT';
  return hasOneHolder && activeHeadIds.length > 0 && !activeHeadIds.includes(magistratId);
}

/** the vacancies the table of the Cour de cassation shows: it has one row per magistrat and position */
export function courtOfCassationVacanciesOf(vacancies: readonly DeclaredVacancy[]): DeclaredVacancy[] {
  return vacancies.filter((vacancy) => vacancy.courtId === COURT_OF_CASSATION_ID && !hasLapsed(vacancy));
}

/**
 * the vacancies the other tables can show, which have one row per court: the latest of each head in post or, on a
 * court without one, the latest its former heads left
 */
export function courtVacanciesOf(vacancies: readonly DeclaredVacancy[]): DeclaredVacancy[] {
  const latest = new Map<string, DeclaredVacancy>();
  for (const vacancy of vacancies) {
    const { activeHeadIds, courtId, magistratId, startDate } = vacancy;
    if (courtId === COURT_OF_CASSATION_ID || hasLapsed(vacancy)) continue;

    const key = activeHeadIds.length > 0 ? `${courtId} ${magistratId}` : courtId;
    const other = latest.get(key);
    if (!other || startDate.isAfter(other.startDate)) latest.set(key, vacancy);
  }
  return [...latest.values()];
}

export class MissingReasonDetail extends Error {}
export class NoDeclaredVacancy extends Error {}
export class UnknownVacancyAttachment extends Error {}

export class PositionVacancyAttachmentRemoved {
  constructor(
    readonly fileId: string,
    readonly magistratId: string,
    readonly positionId: number,
  ) {}
}

export class PositionVacancyAttachmentRenamed {
  constructor(
    readonly fileId: string,
    readonly name: string,
  ) {}
}

export class PositionVacancyDeclared {
  constructor(
    readonly authorId: string,
    readonly fileIds: readonly string[],
    readonly magistratId: string,
    readonly positionId: number,
    readonly reason: VacancyReason,
    readonly reasonDetail: string | null,
    readonly startDate: DateOnly,
  ) {}
}

export class PositionVacancyWithdrawn {
  constructor(
    readonly magistratId: string,
    readonly positionId: number,
  ) {}
}

export type PositionVacancyEvent =
  | PositionVacancyAttachmentRemoved
  | PositionVacancyAttachmentRenamed
  | PositionVacancyDeclared
  | PositionVacancyWithdrawn;

export class PositionVacancy {
  readonly #messages: PositionVacancyEvent[] = [];

  private constructor(
    readonly magistratId: string,
    readonly positionId: number,
    /** null while no vacancy is declared */
    private readonly attachmentIds: readonly string[] | null,
  ) {}

  get messages(): readonly PositionVacancyEvent[] {
    return this.#messages;
  }

  static from(props: {
    attachmentIds: readonly string[] | null;
    magistratId: string;
    positionId: number;
  }): PositionVacancy {
    return new PositionVacancy(props.magistratId, props.positionId, props.attachmentIds);
  }

  /** declaring again replaces the reason and the date: the attachments add up */
  declare(command: {
    authorId: string;
    fileIds: readonly string[];
    reason: VacancyReason;
    reasonDetail: string | null;
    startDate: DateOnly;
  }): void {
    const reasonDetail = command.reasonDetail?.trim() || null;
    if (isDetailRequired(command.reason) && !reasonDetail) throw new MissingReasonDetail();

    this.#messages.push(
      new PositionVacancyDeclared(
        command.authorId,
        command.fileIds,
        this.magistratId,
        this.positionId,
        command.reason,
        isDetailRequired(command.reason) ? reasonDetail : null,
        command.startDate,
      ),
    );
  }

  removeAttachment(fileId: string): void {
    this.#assertAttached(fileId);
    this.#messages.push(new PositionVacancyAttachmentRemoved(fileId, this.magistratId, this.positionId));
  }

  renameAttachment(fileId: string, name: string): void {
    this.#assertAttached(fileId);
    this.#messages.push(new PositionVacancyAttachmentRenamed(fileId, name));
  }

  withdraw(): void {
    if (!this.attachmentIds) throw new NoDeclaredVacancy();
    this.#messages.push(new PositionVacancyWithdrawn(this.magistratId, this.positionId));
  }

  #assertAttached(fileId: string): void {
    if (!this.attachmentIds?.includes(fileId)) throw new UnknownVacancyAttachment();
  }
}
