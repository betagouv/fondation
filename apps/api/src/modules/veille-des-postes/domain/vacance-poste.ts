import type { DateOnly } from '../../../utils/date-only';
import { currentPosteIdOf } from '../../shared/current-poste';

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

/** a vacance holds while LOLFI keeps its magistrat active on its poste */
export function hasLapsed(
  vacance: { posteId: number },
  magistrat: { currentPosteId: string | null; status: string },
): boolean {
  return magistrat.status !== 'ACTIVE' || currentPosteIdOf(magistrat.currentPosteId) !== vacance.posteId;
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
