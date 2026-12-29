import { DateOnly } from '../../../../utils/date-only';
import { makeId } from '../../../../utils/id';
import { isDefined } from '../../../../utils/is-defined';
import { partition } from '../../../../utils/iterables';
import { TimeOnly } from '../../../../utils/time-only';
import { FormationEnum } from '../../../shared/formation.enum';
import { NominationFileAttachmentTypeEnum } from '../../../shared/nomination-file-attachment-type.enum';
import {
  NominationFileOutcome,
  NominationFileOutcomeEnum,
} from '../../../shared/nomination-file-outcome.enum';
import * as policies from '../../../shared/policies/nomination-file.policies';
import type { Impersonation } from '../../../shared/policies/personal-content.policies';
import { PriorityEnum } from '../../../shared/priority.enum';
import type { RoleEnum } from '../../../shared/role.enum';
import { TypeDeSaisineEnum } from '../../../shared/type-de-saisine.enum';
import { UserStatus } from '../../../shared/user-status.enum';

import type { PublishableAuditions } from './audition-publication';
import { AutoAffectations } from './auto-affectation';
import { type FileRapporteurs, nonDeportableMembres, refusedRapporteurs } from './membre-deport';
import { NominationFileSnapshot } from './nomination-file-snapshot';
import {
  LodamTransparenceFile,
  LodamTransparenceFileEntity,
  LolfiTransparenceFile,
} from './transparence-file';

export class SessionTransparenceFileRapporteursAffected {
  constructor(
    readonly sessionId: string,
    readonly versionId: string | null,
    readonly affectations: readonly {
      nominationFileId: string;
      rapporteurIds: readonly string[];
    }[],
  ) {}
}

export class SessionTransparenceFilePrioritiesUpdated {
  constructor(
    readonly sessionId: string,
    readonly nominationFileId: string,
    readonly priorities: readonly PriorityEnum[],
  ) {}
}

export class SessionTransparenceAffectationVersionPublished {
  constructor(
    readonly sessionId: string,
    readonly versionId: string | undefined,
    readonly userId: string,
  ) {}
}

export class SessionTransparenceAffectationVersionCreated {
  constructor(
    readonly sessionId: string,
    readonly version: { id: string; version: number },
    /** whose change reopened the affectations, null when the application did */
    readonly authorId: string | null,
  ) {}
}

export class SessionTransparenceCreated {
  constructor(
    readonly sessionId: string,
    readonly name: string,
    readonly typeDeSaisine: TypeDeSaisineEnum,
    readonly formation: FormationEnum,
    readonly date: DateOnly,
    readonly observationClosingDate: DateOnly,
    readonly dueDate: DateOnly | null,
    readonly positionStartDate: DateOnly | null,
    readonly lolfiSessionId: number | null,
  ) {}
}

export class LodamSessionTransparenceFilesCreated {
  constructor(
    readonly sessionId: string,
    readonly files: readonly LodamTransparenceFileEntity[],
  ) {}
}

export class SessionTransparenceLolfiFilesAssociated {
  constructor(
    readonly sessionId: string,
    readonly files: readonly LolfiTransparenceFile[],
  ) {}
}

export class SessionTransparenceFilesObserversUpdated {
  constructor(
    readonly sessionId: string,
    readonly nominationFileObservers: readonly {
      id: string;
      observers: readonly string[];
    }[],
  ) {}
}

export class SessionTransparenceAttachmentAdded {
  constructor(
    readonly sessionId: string,
    readonly file: { id: string },
  ) {}
}

export class SessionTransparenceAttachmentRemoved {
  constructor(
    readonly sessionId: string,
    readonly fileId: string,
  ) {}
}

export class SessionTransparenceAttachmentRenamed {
  constructor(
    readonly sessionId: string,
    readonly fileId: string,
    readonly name: string,
  ) {}
}

export class SessionTransparenceFileAttachmentAdded {
  constructor(
    readonly nominationFileId: string,
    readonly file: { id: string },
    readonly type: NominationFileAttachmentTypeEnum,
  ) {}
}

export class SessionTransparenceFileAttachmentRemoved {
  constructor(
    readonly nominationFileId: string,
    readonly fileId: string,
  ) {}
}

export class SessionTransparenceFileAttachmentRenamed {
  constructor(
    readonly nominationFileId: string,
    readonly fileId: string,
    readonly name: string,
  ) {}
}

export class SessionTransparenceUpdated {
  constructor(
    readonly sessionId: string,
    readonly data: {
      date: DateOnly;
      dsjPresentationDate: DateOnly | null;
      dueDate: DateOnly | null;
      name: string;
      observationsClosingDate: DateOnly;
      positionStartDate: DateOnly | null;
    },
  ) {}
}

export class SessionTransparenceCommentWritten {
  constructor(
    readonly sessionId: string,
    readonly comment: string | null,
    readonly userId: string,
    readonly impersonatorId: string | null,
  ) {}
}

export class SessionTransparenceOutcomeDefined {
  constructor(
    readonly nominationFileId: string,
    readonly outcome: NominationFileOutcomeEnum | null,
    readonly comment: string | null,
  ) {}
}

export class SessionTransparenceAuditionScheduled {
  constructor(
    readonly sessionId: string,
    readonly nominationFileId: string,
    readonly auditionDateTime: { date: DateOnly; time: TimeOnly },
    readonly userId: string,
    readonly impersonatorId: string | null,
  ) {}
}

export class SessionTransparenceAuditionRequestDefined {
  constructor(
    readonly sessionId: string,
    readonly nominationFileId: string,
    readonly requested: boolean,
    readonly userId: string,
    readonly impersonatorId: string | null,
  ) {}
}

export class SessionTransparenceAuditionsPublished {
  constructor(
    readonly sessionId: string,
    readonly auditions: PublishableAuditions,
    readonly userId: string,
    readonly impersonatorId: string | null,
  ) {}
}

export class SessionTransparenceAuditionUnScheduled {
  constructor(
    readonly sessionId: string,
    readonly nominationFileId: string,
    readonly userId: string,
    readonly impersonatorId: string | null,
  ) {}
}

export class SessionTransparenceFileMembreMemoWritten {
  constructor(
    readonly userId: string,
    readonly sessionId: string,
    readonly nominationFileId: string,
    readonly memo: string | null,
  ) {}
}

export class SessionTransparenceFileMembresDeportesUpdated {
  constructor(
    readonly sessionId: string,
    readonly changes: readonly {
      addedMembreIds: readonly string[];
      nominationFileId: string;
      removedMembreIds: readonly string[];
    }[],
    readonly authorId: string,
  ) {}
}

export class SessionTransparenceFileAlertHidden {
  constructor(
    readonly sessionId: string,
    readonly nominationFileId: string,
  ) {}
}

export class SessionTransparenceFileMissingEvaluationUpdated {
  constructor(
    readonly sessionId: string,
    readonly nominationFileId: string,
    readonly missingEvaluation: boolean,
  ) {}
}

export class SessionTransparenceFileMissingEvaluationCommentUpdated {
  constructor(
    readonly sessionId: string,
    readonly nominationFileId: string,
    readonly comment: string | null,
  ) {}
}

export class SessionTransparenceValidated {
  constructor(
    readonly sessionId: string,
    readonly userId: string | null,
  ) {}
}

export class SessionTransparenceDeleted {
  constructor(
    readonly id: string,
    readonly userId: string,
  ) {}
}

export class SessionTransparenceArchived {
  constructor(
    readonly sessionId: string,
    readonly userId: string,
  ) {}
}

type NominationSessionEvent =
  | LodamSessionTransparenceFilesCreated
  | SessionTransparenceFileAlertHidden
  | SessionTransparenceAuditionRequestDefined
  | SessionTransparenceAuditionScheduled
  | SessionTransparenceAuditionsPublished
  | SessionTransparenceAuditionUnScheduled
  | SessionTransparenceCommentWritten
  | SessionTransparenceFileMembreMemoWritten
  | SessionTransparenceFileMembresDeportesUpdated
  | SessionTransparenceFileMissingEvaluationUpdated
  | SessionTransparenceFileMissingEvaluationCommentUpdated
  | SessionTransparenceOutcomeDefined
  | SessionTransparenceLolfiFilesAssociated
  | SessionTransparenceAffectationVersionCreated
  | SessionTransparenceAffectationVersionPublished
  | SessionTransparenceAttachmentAdded
  | SessionTransparenceAttachmentRemoved
  | SessionTransparenceAttachmentRenamed
  | SessionTransparenceFileAttachmentAdded
  | SessionTransparenceFileAttachmentRemoved
  | SessionTransparenceFileAttachmentRenamed
  | SessionTransparenceCreated
  | SessionTransparenceFilePrioritiesUpdated
  | SessionTransparenceFileRapporteursAffected
  | SessionTransparenceFilesObserversUpdated
  | SessionTransparenceUpdated
  | SessionTransparenceValidated
  | SessionTransparenceDeleted
  | SessionTransparenceArchived;

type SessionTransparenceAffectationVersion = {
  id: string;
  isDraft: boolean;
  version: number;
};

export class NonFormationMembreDefinedAsRapporteur extends Error {
  constructor() {
    super(`Impossible d'affecter un membre d'une formation incompatible avec cette session`);
  }
}

export class NonFormationMembreDeporte extends Error {
  constructor() {
    super(`Seul un membre actif de la formation du dossier peut se déporter`);
  }
}

export class RapporteurDeporte extends Error {
  constructor() {
    super(
      `Un rapporteur ne peut pas se déporter : retirez-le d'abord de l'affectation, puis publiez-la s'il est rapporteur dans la version publiée`,
    );
  }
}

export class MembreDeporteAffected extends Error {
  constructor() {
    super(`Un membre déporté d'un dossier ne peut pas y être affecté : retirez d'abord son déport`);
  }
}

export class MagistratExcludedMembreAffected extends Error {
  constructor() {
    super(`Un membre ne peut pas être affecté à un dossier dont le magistrat proposé est exclu pour lui`);
  }
}

/** a membre deactivated since keeps their place on a file, without being offered for other ones */
function isFormationMembreOrKept(
  membreId: string,
  formationMembreIds: ReadonlySet<string>,
  fileMembreIds: ReadonlySet<string> | undefined,
): boolean {
  return formationMembreIds.has(membreId) || !!fileMembreIds?.has(membreId);
}

export class SessionTransparenceAffectationHasUnassignableRapporteurs extends Error {
  constructor(
    readonly errors: readonly {
      deactivatedRapporteurs: readonly string[];
      fileNumber: number;
      unknownRapporteurs: readonly string[];
    }[],
  ) {
    super(`Impossible d'affecter un membre inconnu ou désactivé`);
  }
}

export class UnknownNominationFiles extends Error {
  constructor(readonly unknownFileNumbers: number[]) {
    super(unknownFileNumbers.length > 1 ? `Dossiers inconnus` : 'Dossier inconnu');
  }
}

export class CantUpdateNominationFiles extends Error {
  constructor(readonly fileIds: Set<string>) {
    super();
  }
}

export class NominationFilesNotFound extends Error {
  constructor(readonly fileIds: Set<string>) {
    super();
  }
}

export class SessionTransparenceIsNotDeletable extends Error {
  constructor(readonly sessionId: string) {
    super();
  }
}

export class SessionTransparenceIsNotArchivable extends Error {
  constructor(readonly unreportedFileCount: number) {
    super();
  }
}

export class SessionTransparenceIsArchived extends Error {
  constructor(readonly sessionId: string) {
    super();
  }
}

export class CannotScheduleAuditionOnNominationFile extends Error {
  constructor(readonly nominationFileId: string) {
    super();
  }
}

export class UnrequestedAuditionCannotBeScheduled extends Error {
  constructor(readonly nominationFileId: string) {
    super();
  }
}

export class PositionAuditionCannotBeDismissed extends Error {
  constructor(readonly nominationFileId: string) {
    super();
  }
}

export class MembreMemoNotAllowed extends Error {
  constructor(readonly nominationFileId: string) {
    super();
  }
}

export class SessionTransparence {
  private constructor(
    readonly id: string,
    readonly formation: FormationEnum,
    readonly version: SessionTransparenceAffectationVersion | null,
    private files: Map<
      string,
      {
        auditionRequired: boolean;
        canScheduleAudition: boolean;
        canUpdate: boolean;
        positionRequiresAudition: boolean;
      }
    >,
  ) {}

  static from(props: {
    formation: FormationEnum;
    id: string;
    nominationFiles: readonly NominationFileSnapshot[];
    version: SessionTransparenceAffectationVersion | null;
  }) {
    const files = new Map(
      props.nominationFiles.map(
        (file) =>
          [
            file.id,
            {
              auditionRequired: file.auditionRequired,
              canScheduleAudition: policies.canScheduleAudition(file, { isArchived: false }),
              canUpdate: !policies.nominationFileLock(file, { isArchived: false }),
              positionRequiresAudition: file.positionRequiresAudition,
            },
          ] as const,
      ),
    );

    return new SessionTransparence(props.id, props.formation, props.version, files);
  }

  static create(command: {
    date: DateOnly;
    dueDate: DateOnly | null;
    formation: FormationEnum;
    lolfiSessionId: number | null;
    name: string;
    observationClosingDate: DateOnly | null;
    positionStartDate: DateOnly | null;
    typeDeSaisine: 'TRANSPARENCE_GDS';
  }): SessionTransparence {
    const session = SessionTransparence.from({
      formation: command.formation,
      id: makeId('NominationSessionId'),
      nominationFiles: [],
      version: null,
    });

    const observationClosingDate = command.observationClosingDate ?? command.date.plusDays(7);

    session.#messages.push(
      new SessionTransparenceCreated(
        session.id,
        command.name,
        command.typeDeSaisine,
        command.formation,
        command.date,
        observationClosingDate,
        command.dueDate,
        command.positionStartDate,
        command.lolfiSessionId,
      ),
    );

    return session;
  }

  static createLodamNominationTreeAndAffectMembres(
    command: CreateLodamSessionTransparenceCommand,
  ): SessionTransparence {
    const session = this.create({ ...command, lolfiSessionId: null });
    session.validate({ userId: command.userId });

    const membrePerFullName = new Map(
      command.formationMembres.map((membre) => [membre.fullName.toLowerCase(), membre] as const),
    );
    const nominationFileEntities: LodamTransparenceFileEntity[] = [];
    const unassignableRapporteurs: {
      deactivatedRapporteurs: string[];
      fileNumber: number;
      unknownRapporteurs: string[];
    }[] = [];
    const affectations: {
      nominationFileId: string;
      rapporteurIds: readonly string[];
    }[] = [];

    for (const file of command.files) {
      const rapporteurIds: string[] = [];
      const fileUnknownRapporteurs: string[] = [];
      const fileDeactivatedRapporteurs: string[] = [];

      for (const rapporteur of file.rapporteurs) {
        const membre = membrePerFullName.get(rapporteur.toLowerCase());

        if (!membre) fileUnknownRapporteurs.push(rapporteur);
        else if (membre.status === 'DEACTIVATED') fileDeactivatedRapporteurs.push(rapporteur);
        else rapporteurIds.push(membre.id);
      }

      if (fileUnknownRapporteurs.length || fileDeactivatedRapporteurs.length) {
        unassignableRapporteurs.push({
          deactivatedRapporteurs: fileDeactivatedRapporteurs,
          fileNumber: file.fileNumber,
          unknownRapporteurs: fileUnknownRapporteurs,
        });
      } else {
        const nominationFileId = makeId('NominationFileId');
        nominationFileEntities.push({ ...file, id: nominationFileId });

        if (rapporteurIds.length > 0) {
          affectations.push({ nominationFileId, rapporteurIds });
        }
      }
    }

    if (unassignableRapporteurs.length) {
      throw new SessionTransparenceAffectationHasUnassignableRapporteurs(unassignableRapporteurs);
    }

    session.files = new Map(
      nominationFileEntities.map(
        (x) =>
          [
            x.id,
            {
              auditionRequired: false,
              canScheduleAudition: true,
              canUpdate: true,
              positionRequiresAudition: false,
            },
          ] as const,
      ),
    );

    session.#messages.push(new LodamSessionTransparenceFilesCreated(session.id, nominationFileEntities));

    if (affectations.length > 0) {
      session.affectNominationFileRapporteurs({
        affectations,
        authorId: null,
        formationMembreIds: new Set(command.formationMembres.map(({ id }) => id)),
        // the magistrat is identified when the files are inserted: an imported rapporteur who excluded
        // them stays in place with a warning, like one who excludes them afterwards
        magistratExcludedMembreIdsByFile: new Map(),
        // nobody can be déporté on a session that does not exist yet
        membreDeporteIdsByFile: new Map(),
      });
    }

    return session;
  }

  associateLolfiFiles(command: { files: readonly LolfiTransparenceFile[] }): void {
    this.#messages.push(new SessionTransparenceLolfiFilesAssociated(this.id, command.files));
  }

  setNominationFilePriority(props: { nominationFileId: string; priorities: PriorityEnum[] }) {
    this.assertsCanUpdateFiles(props.nominationFileId);

    this.#messages.push(
      new SessionTransparenceFilePrioritiesUpdated(this.id, props.nominationFileId, props.priorities),
    );
  }

  affectNominationFileRapporteurs(command: {
    affectations: readonly {
      nominationFileId: string;
      rapporteurIds: readonly string[];
    }[];
    assignedRapporteurIds?: ReadonlyMap<string, ReadonlySet<string>>;
    authorId: string | null;
    formationMembreIds: Set<string>;
    magistratExcludedMembreIdsByFile: ReadonlyMap<string, ReadonlySet<string>>;
    membreDeporteIdsByFile: ReadonlyMap<string, ReadonlySet<string>>;
  }) {
    this.assertsCanUpdateFiles(...command.affectations.map(({ nominationFileId }) => nominationFileId));
    this.assertsNoRefusedRapporteur(command);

    let versionId = this.version?.id;

    if (this.version && !this.version.isDraft) {
      versionId = makeId('AffectationVersionId');
      this.#messages.push(
        new SessionTransparenceAffectationVersionCreated(
          this.id,
          { id: versionId, version: this.version.version + 1 },
          command.authorId,
        ),
      );
    }

    const allRapporteursAreFormationMembres = command.affectations.every(
      ({ nominationFileId, rapporteurIds }) =>
        rapporteurIds.every((rapporteurId) =>
          isFormationMembreOrKept(
            rapporteurId,
            command.formationMembreIds,
            command.assignedRapporteurIds?.get(nominationFileId),
          ),
        ),
    );

    if (!allRapporteursAreFormationMembres) {
      throw new NonFormationMembreDefinedAsRapporteur();
    }

    this.#messages.push(
      new SessionTransparenceFileRapporteursAffected(this.id, versionId ?? null, command.affectations),
    );
  }

  publishAffectationVersion(props: { userId: string }) {
    if (this.version && !this.version.isDraft) return;

    this.#messages.push(
      new SessionTransparenceAffectationVersionPublished(this.id, this.version?.id, props.userId),
    );
  }

  autoAffectNominationFileRapporteurs(command: {
    authorId: string;
    autoAffectations: AutoAffectations;
    formationMembreIds: Set<string>;
  }) {
    const affectations = command.autoAffectations.distribute();
    this.affectNominationFileRapporteurs({
      affectations,
      authorId: command.authorId,
      formationMembreIds: command.formationMembreIds,
      magistratExcludedMembreIdsByFile: command.autoAffectations.magistratExcludedMembreIdsByFile,
      membreDeporteIdsByFile: command.autoAffectations.membreDeporteIdsByFile,
    });
  }

  updateNominationFileObservers(command: {
    existingNominationFiles: readonly { id: string; fileNumber: number }[];
    nominationFiles: readonly { fileNumber: number; observers: string[] }[];
  }): void {
    const existingNominationFiles = new Map(
      command.existingNominationFiles.map((x) => [x.fileNumber, x.id] as const),
    );

    const files = command.nominationFiles.map((file) => {
      const existingId = existingNominationFiles.get(file.fileNumber);
      return existingId ? { id: existingId, observers: file.observers } : file;
    });

    const [knownFiles, unknownFiles] = partition(
      files,
      (file): file is { id: string; observers: string[] } => 'id' in file && isDefined(file.id),
    );

    if (unknownFiles.length > 0) {
      throw new UnknownNominationFiles(unknownFiles.map(({ fileNumber }) => fileNumber));
    }

    this.assertsCanUpdateFiles(...knownFiles.map(({ id }) => id));
    this.#messages.push(new SessionTransparenceFilesObserversUpdated(this.id, knownFiles));
  }

  addAttachments(command: { files: { id: string }[] }) {
    for (const file of command.files) {
      this.#messages.push(new SessionTransparenceAttachmentAdded(this.id, file));
    }
  }

  removeAttachment(command: { fileId: string }) {
    this.#messages.push(new SessionTransparenceAttachmentRemoved(this.id, command.fileId));
  }

  renameAttachment(command: { fileId: string; name: string }) {
    this.#messages.push(new SessionTransparenceAttachmentRenamed(this.id, command.fileId, command.name));
  }

  update(command: {
    date: DateOnly;
    dsjPresentationDate: DateOnly | null;
    dueDate: DateOnly | null;
    name: string;
    observationsClosingDate: DateOnly;
    positionStartDate: DateOnly | null;
  }): void {
    this.#messages.push(new SessionTransparenceUpdated(this.id, command));
  }

  writeComment(command: { comment: string; impersonatorId: string | null; userId: string }): void {
    this.#messages.push(
      new SessionTransparenceCommentWritten(
        this.id,
        command.comment.trim() || null,
        command.userId,
        command.impersonatorId,
      ),
    );
  }

  defineNominationFileOutcome(command: { nominationFileId: string; outcome: NominationFileOutcome | null }) {
    this.assertsCanUpdateFiles(command.nominationFileId);

    this.#messages.push(
      new SessionTransparenceOutcomeDefined(
        command.nominationFileId,
        command.outcome?.outcome ?? null,
        command.outcome?.comment ?? null,
      ),
    );
  }

  unscheduleAudition(command: { impersonatorId: string | null; nominationFileId: string; userId: string }) {
    this.#messages.push(
      new SessionTransparenceAuditionUnScheduled(
        this.id,
        command.nominationFileId,
        command.userId,
        command.impersonatorId,
      ),
    );
  }

  defineAuditionRequest(command: {
    impersonatorId: string | null;
    nominationFileId: string;
    requested: boolean;
    userId: string;
  }) {
    this.assertsCanScheduleAudition(command.nominationFileId);
    if (!command.requested && this.files.get(command.nominationFileId)?.positionRequiresAudition) {
      throw new PositionAuditionCannotBeDismissed(command.nominationFileId);
    }

    this.#messages.push(
      new SessionTransparenceAuditionRequestDefined(
        this.id,
        command.nominationFileId,
        command.requested,
        command.userId,
        command.impersonatorId,
      ),
    );
  }

  publishAuditions(command: {
    auditions: PublishableAuditions;
    impersonatorId: string | null;
    lastPublished: PublishableAuditions | null;
    userId: string;
  }) {
    if (command.lastPublished?.equals(command.auditions)) return;

    this.#messages.push(
      new SessionTransparenceAuditionsPublished(
        this.id,
        command.auditions,
        command.userId,
        command.impersonatorId,
      ),
    );
  }

  scheduleAudition(command: {
    auditionDateTime: { date: DateOnly; time: TimeOnly };
    impersonatorId: string | null;
    nominationFileId: string;
    userId: string;
  }) {
    this.assertsCanScheduleAudition(command.nominationFileId);
    // a date only comes once the audition is planned, by the position or the secretariat
    if (!this.files.get(command.nominationFileId)?.auditionRequired) {
      throw new UnrequestedAuditionCannotBeScheduled(command.nominationFileId);
    }

    this.#messages.push(
      new SessionTransparenceAuditionScheduled(
        this.id,
        command.nominationFileId,
        command.auditionDateTime,
        command.userId,
        command.impersonatorId,
      ),
    );
  }

  writeNominationFileMembreMemo(command: {
    memo: string;
    nominationFileId: string;
    rapporteurIds: readonly string[];
    user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum };
  }) {
    if (
      !this.files.has(command.nominationFileId) ||
      policies.membreMemoVisibility(command, command.user) !== 'VISIBLE'
    ) {
      throw new MembreMemoNotAllowed(command.nominationFileId);
    }

    this.#messages.push(
      new SessionTransparenceFileMembreMemoWritten(
        command.user.id,
        this.id,
        command.nominationFileId,
        command.memo.trim() || null,
      ),
    );
  }

  updateMissingEvaluation(command: { nominationFileId: string; missingEvaluation: boolean }) {
    this.assertsCanUpdateFiles(command.nominationFileId);

    this.#messages.push(
      new SessionTransparenceFileMissingEvaluationUpdated(
        this.id,
        command.nominationFileId,
        command.missingEvaluation,
      ),
    );

    if (!command.missingEvaluation) {
      this.#messages.push(
        new SessionTransparenceFileMissingEvaluationCommentUpdated(this.id, command.nominationFileId, null),
      );
    }
  }

  updateMissingEvaluationComment(command: { nominationFileId: string; comment: string | null }) {
    this.assertsCanUpdateFiles(command.nominationFileId);

    this.#messages.push(
      new SessionTransparenceFileMissingEvaluationCommentUpdated(
        this.id,
        command.nominationFileId,
        command.comment,
      ),
    );
  }

  updateMembresDeportes(command: {
    authorId: string;
    deports: readonly { membreIds: readonly string[]; nominationFileId: string }[];
    formationMembreIds: ReadonlySet<string>;
    membreDeporteIdsByFile: ReadonlyMap<string, ReadonlySet<string>>;
    rapporteursByFile: ReadonlyMap<string, FileRapporteurs>;
  }) {
    this.assertsCanUpdateFiles(...command.deports.map(({ nominationFileId }) => nominationFileId));

    const deports = command.deports.map(({ membreIds, nominationFileId }) => ({
      membreIds: [...new Set(membreIds)],
      nominationFileId,
    }));
    const allDeportesAreFormationMembres = deports.every(({ membreIds, nominationFileId }) =>
      membreIds.every((id) =>
        isFormationMembreOrKept(
          id,
          command.formationMembreIds,
          command.membreDeporteIdsByFile.get(nominationFileId),
        ),
      ),
    );
    if (!allDeportesAreFormationMembres) throw new NonFormationMembreDeporte();

    const changes = deports
      .map(({ membreIds, nominationFileId }) => {
        const formerMembreIds = command.membreDeporteIdsByFile.get(nominationFileId) ?? new Set<string>();
        return {
          addedMembreIds: membreIds.filter((id) => !formerMembreIds.has(id)),
          nominationFileId,
          removedMembreIds: [...formerMembreIds.difference(new Set(membreIds))],
        };
      })
      .filter(
        ({ addedMembreIds, removedMembreIds }) => addedMembreIds.length > 0 || removedMembreIds.length > 0,
      );
    const addsARapporteur = changes.some(({ addedMembreIds, nominationFileId }) => {
      const rapporteurs = command.rapporteursByFile.get(nominationFileId);
      if (!rapporteurs) return false;
      const nonDeportableIds = new Set(nonDeportableMembres(rapporteurs).map(({ id }) => id));
      return addedMembreIds.some((id) => nonDeportableIds.has(id));
    });
    if (addsARapporteur) throw new RapporteurDeporte();
    if (changes.length === 0) return;

    this.#messages.push(
      new SessionTransparenceFileMembresDeportesUpdated(this.id, changes, command.authorId),
    );
  }

  hideAlert(command: { nominationFileId: string }) {
    this.assertsCanUpdateFiles(command.nominationFileId);

    this.#messages.push(new SessionTransparenceFileAlertHidden(this.id, command.nominationFileId));
  }

  addNominationFileAttachments(command: {
    files: { id: string }[];
    nominationFileId: string;
    type: NominationFileAttachmentTypeEnum;
  }) {
    this.assertsCanUpdateFiles(command.nominationFileId);

    for (const file of command.files) {
      this.#messages.push(
        new SessionTransparenceFileAttachmentAdded(command.nominationFileId, file, command.type),
      );
    }
  }

  removeNominationFileAttachment(command: { nominationFileId: string; fileId: string }) {
    this.assertsCanUpdateFiles(command.nominationFileId);

    this.#messages.push(
      new SessionTransparenceFileAttachmentRemoved(command.nominationFileId, command.fileId),
    );
  }

  renameNominationFileAttachment(command: { fileId: string; name: string; nominationFileId: string }) {
    this.assertsCanUpdateFiles(command.nominationFileId);

    this.#messages.push(
      new SessionTransparenceFileAttachmentRenamed(command.nominationFileId, command.fileId, command.name),
    );
  }

  validate(command: { userId: string | null }): void {
    this.#messages.push(new SessionTransparenceValidated(this.id, command.userId));
  }

  archive(command: { userId: string; unreportedFileCount: number }): void {
    if (command.unreportedFileCount > 0) {
      throw new SessionTransparenceIsNotArchivable(command.unreportedFileCount);
    }

    this.#messages.push(new SessionTransparenceArchived(this.id, command.userId));
  }

  delete(command: { userId: string; attachmentsCount: number; affectedRapporteursCount: number }): void {
    if (command.attachmentsCount !== 0 || command.affectedRapporteursCount !== 0) {
      throw new SessionTransparenceIsNotDeletable(this.id);
    }

    if (this.version?.isDraft) {
      this.publishAffectationVersion(command);
    }

    this.#messages.push(new SessionTransparenceDeleted(this.id, command.userId));
  }

  private assertsCanScheduleAudition(nominationFileId: string): void {
    this.assertsCanUpdateFiles(nominationFileId);

    if (!this.files.get(nominationFileId)?.canScheduleAudition) {
      throw new CannotScheduleAuditionOnNominationFile(nominationFileId);
    }
  }

  private assertsNoRefusedRapporteur(command: {
    affectations: readonly { nominationFileId: string; rapporteurIds: readonly string[] }[];
    assignedRapporteurIds?: ReadonlyMap<string, ReadonlySet<string>>;
    magistratExcludedMembreIdsByFile: ReadonlyMap<string, ReadonlySet<string>>;
    membreDeporteIdsByFile: ReadonlyMap<string, ReadonlySet<string>>;
  }): void {
    const refused = command.affectations.flatMap(({ nominationFileId, rapporteurIds }) =>
      refusedRapporteurs({
        assignedIds: command.assignedRapporteurIds?.get(nominationFileId) ?? new Set(),
        deporteIds: command.membreDeporteIdsByFile.get(nominationFileId) ?? new Set(),
        magistratExcludedIds: command.magistratExcludedMembreIdsByFile.get(nominationFileId) ?? new Set(),
        rapporteurIds,
      }),
    );
    if (refused.some(({ reason }) => reason === 'DEPORTE')) throw new MembreDeporteAffected();
    if (refused.length > 0) throw new MagistratExcludedMembreAffected();
  }

  private assertsCanUpdateFiles(...nominationFileIds: readonly string[]): void {
    const unknownIds = new Set<string>();
    const nonUpdatableIds = new Set<string>();
    for (const id of nominationFileIds) {
      const file = this.files.get(id);
      if (!file) unknownIds.add(id);
      else if (!file.canUpdate) nonUpdatableIds.add(id);
    }

    if (unknownIds.size) throw new NominationFilesNotFound(unknownIds);
    if (nonUpdatableIds.size) {
      throw new CantUpdateNominationFiles(nonUpdatableIds);
    }
  }

  #messages: NominationSessionEvent[] = [];
  get messages(): readonly NominationSessionEvent[] {
    return this.#messages;
  }
}

export type CreateLodamSessionTransparenceCommand = {
  date: DateOnly;
  dueDate: DateOnly | null;
  files: readonly LodamTransparenceFile[];
  formation: FormationEnum;
  formationMembres: readonly { id: string; fullName: string; status: UserStatus }[];
  name: string;
  observationClosingDate: DateOnly;
  positionStartDate: DateOnly | null;
  typeDeSaisine: 'TRANSPARENCE_GDS';
  userId: string | null;
};
