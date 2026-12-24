import { Id, makeId } from '../../../../utils/id';
import type { FormationEnum } from '../../../shared/formation.enum';
import { canWriteSummary } from '../../../shared/policies/summary.policies';
import type { RoleEnum } from '../../../shared/role.enum';
import type { UserFonctionAuCsmEnum } from '../../../shared/user-fonction-au-csm.enum';

const PRESIDENT_OF = {
  PARQUET: 'PRESIDENT_PARQUET',
  SIEGE: 'PRESIDENT_SIEGE',
} as const satisfies Record<FormationEnum, UserFonctionAuCsmEnum>;

export class SummaryCreated {
  constructor(
    readonly sessionId: string,
    readonly nominationFileId: Id<'SummaryId'>,
  ) {}
}

export class AttachedFilesToSummary {
  constructor(
    readonly id: Id<'SummaryId'>,
    readonly fileIds: readonly string[],
  ) {}
}

export class DetachedFilesFromSummary {
  constructor(
    readonly id: Id<'SummaryId'>,
    readonly fileIds: readonly string[],
  ) {}
}

export class RenamedSummaryFile {
  constructor(
    readonly id: Id<'SummaryId'>,
    readonly fileId: string,
    readonly name: string,
  ) {}
}

export class IncludedFilesInSummaryContent {
  constructor(
    readonly id: Id<'SummaryId'>,
    readonly fileIds: readonly string[],
  ) {}
}

export class SummaryContentWritten {
  constructor(
    readonly id: Id<'SummaryId'>,
    readonly content: string,
    readonly newAuthorId: string | null,
  ) {}
}

export class UpdatedSummaryReaderList {
  constructor(
    readonly id: Id<'SummaryId'>,
    readonly readerIds: readonly string[],
  ) {}
}

type SummaryMessage =
  | SummaryCreated
  | AttachedFilesToSummary
  | DetachedFilesFromSummary
  | RenamedSummaryFile
  | IncludedFilesInSummaryContent
  | SummaryContentWritten
  | UpdatedSummaryReaderList;

export class Summary {
  constructor(
    readonly id: Id<'SummaryId'>,
    readonly authorId: string | null,
    private readonly readerIds: ReadonlySet<string>,
  ) {}

  static from(props: {
    authorId: string | null;
    id: string;
    readerIds: readonly string[];
    sessionId: string;
    sessionIsArchived: boolean;
  }) {
    if (props.sessionIsArchived) throw new SummarySessionIsArchived(props.sessionId);

    return new Summary(makeId('SummaryId', props.id), props.authorId, new Set(props.readerIds));
  }

  /** files are still added to the synthèse of a figé dossier, but those it holds stay as they are */
  static canManageAttachments(props: { canWrite: boolean; isNominationFileLocked: boolean }): boolean {
    return props.canWrite && !props.isNominationFileLocked;
  }

  static create(props: { nominationFileId: string; sessionId: string; sessionIsArchived: boolean }): Summary {
    if (props.sessionIsArchived) throw new SummarySessionIsArchived(props.sessionId);

    const summary = new Summary(makeId('SummaryId', props.nominationFileId), null, new Set());

    summary.#messages.push(new SummaryCreated(props.sessionId, summary.id));

    return summary;
  }

  /** asked by the CSM on 2026-10-30, not to scroll for the two readers of nearly every summary */
  static inReadingOrder<
    T extends { firstName: string; fonctionAuCsm: UserFonctionAuCsmEnum | null; lastName: string },
  >(readers: readonly T[], formation: FormationEnum): T[] {
    const rank = ({ fonctionAuCsm }: T) =>
      fonctionAuCsm === PRESIDENT_OF[formation] ? 0 : fonctionAuCsm === 'SECRETAIRE_GENERAL' ? 1 : 2;
    const byName = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base' });

    return readers.toSorted(
      (a, b) => rank(a) - rank(b) || byName(a.lastName, b.lastName) || byName(a.firstName, b.firstName),
    );
  }

  attachFiles(command: { fileIds: readonly string[]; user: { id: string; role: RoleEnum } }): void {
    this.assertsCanWrite(command.user);
    if (command.fileIds.length === 0) return;

    this.#messages.push(new AttachedFilesToSummary(this.id, command.fileIds));
  }

  detachFiles(command: {
    fileIds: readonly string[];
    isNominationFileLocked: boolean;
    user: { id: string; role: RoleEnum };
  }): void {
    this.assertsCanWrite(command.user);
    if (command.fileIds.length === 0) return;
    this.assertsAttachmentsUnlocked(command);

    this.#messages.push(new DetachedFilesFromSummary(this.id, command.fileIds));
  }

  renameFile(command: {
    fileId: string;
    isNominationFileLocked: boolean;
    name: string;
    user: { id: string; role: RoleEnum };
  }): void {
    this.assertsCanWrite(command.user);
    this.assertsAttachmentsUnlocked(command);

    this.#messages.push(new RenamedSummaryFile(this.id, command.fileId, command.name));
  }

  includeFilesIntoContent(command: {
    fileIds: readonly string[];
    user: { id: string; role: RoleEnum };
  }): void {
    this.assertsCanWrite(command.user);
    if (command.fileIds.length === 0) return;

    this.#messages.push(new IncludedFilesInSummaryContent(this.id, command.fileIds));
  }

  /** a reader deactivated since stays a reader, but no longer joins a summary */
  updateReadersList(command: { availableUserIds: Set<string>; readerIds: readonly string[] }): void {
    for (const readerId of command.readerIds) {
      if (!command.availableUserIds.has(readerId) && !this.readerIds.has(readerId)) {
        throw new UnknownReader(readerId);
      }
    }

    this.#messages.push(
      new UpdatedSummaryReaderList(
        this.id,
        this.authorId ? command.readerIds.filter((id) => id !== this.authorId) : command.readerIds,
      ),
    );
  }

  writeContent(command: { content: string; user: { id: string; role: RoleEnum } }): void {
    this.assertsCanWrite(command.user);

    const newAuthorId = this.authorId ? null : command.user.id;
    this.#messages.push(new SummaryContentWritten(this.id, command.content, newAuthorId));
  }

  private assertsCanWrite(user: { id: string; role: RoleEnum }): void {
    if (!canWriteSummary(this, user)) throw new OnlyAuthorCanWriteSummary(this.id, this.authorId, user.id);
  }

  private assertsAttachmentsUnlocked(command: { isNominationFileLocked: boolean }): void {
    if (command.isNominationFileLocked) throw new SummaryAttachmentsLocked(this.id);
  }

  readonly #messages: SummaryMessage[] = [];
  get messages(): readonly SummaryMessage[] {
    return this.#messages;
  }
}

export class SummaryAttachmentsLocked extends Error {
  constructor(readonly id: Id<'SummaryId'>) {
    super();
  }
}

export class SummarySessionIsArchived extends Error {
  constructor(readonly sessionId: string) {
    super();
  }
}

export class UnknownReader extends Error {
  constructor(readonly readerId: string) {
    super();
  }
}

export class OnlyAuthorCanWriteSummary extends Error {
  constructor(
    readonly nominationFileId: string,
    readonly authorId: string | null,
    readonly userId: string,
  ) {
    super();
  }
}
