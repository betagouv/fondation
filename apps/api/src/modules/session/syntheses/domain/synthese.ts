import { Id, makeId } from '../../../../utils/id';
import type { FormationEnum } from '../../../shared/formation.enum';
import { canWriteSynthese } from '../../../shared/policies/synthese.policies';
import type { RoleEnum } from '../../../shared/role.enum';
import type { UserFonctionAuCsmEnum } from '../../../shared/user-fonction-au-csm.enum';

const PRESIDENT_OF = {
  PARQUET: 'PRESIDENT_PARQUET',
  SIEGE: 'PRESIDENT_SIEGE',
} as const satisfies Record<FormationEnum, UserFonctionAuCsmEnum>;

export class SyntheseCreated {
  constructor(
    readonly sessionId: string,
    readonly nominationFileId: Id<'SyntheseId'>,
  ) {}
}

export class AttachedFilesToSynthese {
  constructor(
    readonly id: Id<'SyntheseId'>,
    readonly fileIds: readonly string[],
  ) {}
}

export class DetachedFilesFromSynthese {
  constructor(
    readonly id: Id<'SyntheseId'>,
    readonly fileIds: readonly string[],
  ) {}
}

export class RenamedSyntheseFile {
  constructor(
    readonly id: Id<'SyntheseId'>,
    readonly fileId: string,
    readonly name: string,
  ) {}
}

export class IncludedFilesInSyntheseContent {
  constructor(
    readonly id: Id<'SyntheseId'>,
    readonly fileIds: readonly string[],
  ) {}
}

export class SyntheseContentWritten {
  constructor(
    readonly id: Id<'SyntheseId'>,
    readonly content: string,
    readonly newAuthorId: string | null,
  ) {}
}

export class UpdatedSyntheseReaderList {
  constructor(
    readonly id: Id<'SyntheseId'>,
    readonly readerIds: readonly string[],
  ) {}
}

type SyntheseMessage =
  | SyntheseCreated
  | AttachedFilesToSynthese
  | DetachedFilesFromSynthese
  | RenamedSyntheseFile
  | IncludedFilesInSyntheseContent
  | SyntheseContentWritten
  | UpdatedSyntheseReaderList;

export class Synthese {
  constructor(
    readonly id: Id<'SyntheseId'>,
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
    if (props.sessionIsArchived) throw new SyntheseSessionIsArchived(props.sessionId);

    return new Synthese(makeId('SyntheseId', props.id), props.authorId, new Set(props.readerIds));
  }

  /** files are still added to the synthèse of a figé dossier, but those it holds stay as they are */
  static canManageAttachments(props: { canWrite: boolean; isNominationFileLocked: boolean }): boolean {
    return props.canWrite && !props.isNominationFileLocked;
  }

  static create(props: {
    nominationFileId: string;
    sessionId: string;
    sessionIsArchived: boolean;
  }): Synthese {
    if (props.sessionIsArchived) throw new SyntheseSessionIsArchived(props.sessionId);

    const synthese = new Synthese(makeId('SyntheseId', props.nominationFileId), null, new Set());

    synthese.#messages.push(new SyntheseCreated(props.sessionId, synthese.id));

    return synthese;
  }

  /** asked by the CSM on 2026-10-30, not to scroll for the two readers of nearly every synthèse */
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

    this.#messages.push(new AttachedFilesToSynthese(this.id, command.fileIds));
  }

  detachFiles(command: {
    fileIds: readonly string[];
    isNominationFileLocked: boolean;
    user: { id: string; role: RoleEnum };
  }): void {
    this.assertsCanWrite(command.user);
    if (command.fileIds.length === 0) return;
    this.assertsAttachmentsUnlocked(command);

    this.#messages.push(new DetachedFilesFromSynthese(this.id, command.fileIds));
  }

  renameFile(command: {
    fileId: string;
    isNominationFileLocked: boolean;
    name: string;
    user: { id: string; role: RoleEnum };
  }): void {
    this.assertsCanWrite(command.user);
    this.assertsAttachmentsUnlocked(command);

    this.#messages.push(new RenamedSyntheseFile(this.id, command.fileId, command.name));
  }

  includeFilesIntoContent(command: {
    fileIds: readonly string[];
    user: { id: string; role: RoleEnum };
  }): void {
    this.assertsCanWrite(command.user);
    if (command.fileIds.length === 0) return;

    this.#messages.push(new IncludedFilesInSyntheseContent(this.id, command.fileIds));
  }

  /** a reader deactivated since stays a reader, but no longer joins a synthèse */
  updateReadersList(command: { availableUserIds: Set<string>; readerIds: readonly string[] }): void {
    for (const readerId of command.readerIds) {
      if (!command.availableUserIds.has(readerId) && !this.readerIds.has(readerId)) {
        throw new UnknownReader(readerId);
      }
    }

    this.#messages.push(
      new UpdatedSyntheseReaderList(
        this.id,
        this.authorId ? command.readerIds.filter((id) => id !== this.authorId) : command.readerIds,
      ),
    );
  }

  writeContent(command: { content: string; user: { id: string; role: RoleEnum } }): void {
    this.assertsCanWrite(command.user);

    const newAuthorId = this.authorId ? null : command.user.id;
    this.#messages.push(new SyntheseContentWritten(this.id, command.content, newAuthorId));
  }

  private assertsCanWrite(user: { id: string; role: RoleEnum }): void {
    if (!canWriteSynthese(this, user)) throw new OnlyAuthorCanWriteSynthese(this.id, this.authorId, user.id);
  }

  private assertsAttachmentsUnlocked(command: { isNominationFileLocked: boolean }): void {
    if (command.isNominationFileLocked) throw new SyntheseAttachmentsLocked(this.id);
  }

  readonly #messages: SyntheseMessage[] = [];
  get messages(): readonly SyntheseMessage[] {
    return this.#messages;
  }
}

export class SyntheseAttachmentsLocked extends Error {
  constructor(readonly id: Id<'SyntheseId'>) {
    super();
  }
}

export class SyntheseSessionIsArchived extends Error {
  constructor(readonly sessionId: string) {
    super();
  }
}

export class UnknownReader extends Error {
  constructor(readonly readerId: string) {
    super();
  }
}

export class OnlyAuthorCanWriteSynthese extends Error {
  constructor(
    readonly nominationFileId: string,
    readonly authorId: string | null,
    readonly userId: string,
  ) {
    super();
  }
}
