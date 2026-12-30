import type { DateOnly } from '../../../utils/date-only';
import { currentPosteIdOf } from '../../shared/current-poste';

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

/** a vacancy holds while LOLFI keeps its magistrat active on its poste */
export function hasLapsed(
  vacancy: { posteId: number },
  magistrat: { currentPosteId: string | null; status: string },
): boolean {
  return magistrat.status !== 'ACTIVE' || currentPosteIdOf(magistrat.currentPosteId) !== vacancy.posteId;
}

export class MissingReasonDetail extends Error {}
export class NoDeclaredVacancy extends Error {}
export class UnknownVacancyAttachment extends Error {}

export class PosteVacancyAttachmentRemoved {
  constructor(
    readonly fileId: string,
    readonly magistratId: string,
    readonly posteId: number,
  ) {}
}

export class PosteVacancyAttachmentRenamed {
  constructor(
    readonly fileId: string,
    readonly name: string,
  ) {}
}

export class PosteVacancyDeclared {
  constructor(
    readonly authorId: string,
    readonly fileIds: readonly string[],
    readonly magistratId: string,
    readonly posteId: number,
    readonly reason: VacancyReason,
    readonly reasonDetail: string | null,
    readonly startDate: DateOnly,
  ) {}
}

export class PosteVacancyWithdrawn {
  constructor(
    readonly magistratId: string,
    readonly posteId: number,
  ) {}
}

export type PosteVacancyEvent =
  | PosteVacancyAttachmentRemoved
  | PosteVacancyAttachmentRenamed
  | PosteVacancyDeclared
  | PosteVacancyWithdrawn;

export class PosteVacancy {
  readonly #messages: PosteVacancyEvent[] = [];

  private constructor(
    readonly magistratId: string,
    readonly posteId: number,
    /** null while no vacancy is declared */
    private readonly attachmentIds: readonly string[] | null,
  ) {}

  get messages(): readonly PosteVacancyEvent[] {
    return this.#messages;
  }

  static from(props: {
    attachmentIds: readonly string[] | null;
    magistratId: string;
    posteId: number;
  }): PosteVacancy {
    return new PosteVacancy(props.magistratId, props.posteId, props.attachmentIds);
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
      new PosteVacancyDeclared(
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
    this.#messages.push(new PosteVacancyAttachmentRemoved(fileId, this.magistratId, this.posteId));
  }

  renameAttachment(fileId: string, name: string): void {
    this.#assertAttached(fileId);
    this.#messages.push(new PosteVacancyAttachmentRenamed(fileId, name));
  }

  withdraw(): void {
    if (!this.attachmentIds) throw new NoDeclaredVacancy();
    this.#messages.push(new PosteVacancyWithdrawn(this.magistratId, this.posteId));
  }

  #assertAttached(fileId: string): void {
    if (!this.attachmentIds?.includes(fileId)) throw new UnknownVacancyAttachment();
  }
}
