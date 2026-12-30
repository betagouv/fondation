import { DateOnly } from '../../../../utils/date-only';
import { makeId } from '../../../../utils/id';
import { isDefined } from '../../../../utils/is-defined';
import { partition } from '../../../../utils/iterables';
import { TimeOnly } from '../../../../utils/time-only';
import { FormationEnum } from '../../../shared/formation.enum';
import { IssueProposition, IssuePropositionEnum } from '../../../shared/issue-proposition.enum';
import type { Impersonation } from '../../../shared/policies/personal-content.policies';
import * as policies from '../../../shared/policies/proposition.policies';
import { PriorityEnum } from '../../../shared/priority.enum';
import { PropositionAttachmentTypeEnum } from '../../../shared/proposition-attachment-type.enum';
import type { RoleEnum } from '../../../shared/role.enum';
import { TypeDeSaisineEnum } from '../../../shared/type-de-saisine.enum';
import { UserStatus } from '../../../shared/user-status.enum';

import type { PublishableAuditions } from './audition-publication';
import { AutoAffectations } from './auto-affectation';
import { nonDeportableMembres, type PropositionRapporteurs, refusedRapporteurs } from './membre-deport';
import { PropositionSnapshot } from './proposition-snapshot';
import {
  LodamTransparenceProposition,
  LodamTransparencePropositionEntity,
  LolfiTransparenceProposition,
} from './transparence-proposition';

export class SessionTransparencePropositionRapporteursAffected {
  constructor(
    readonly sessionId: string,
    readonly versionId: string | null,
    readonly affectations: readonly {
      propositionId: string;
      rapporteurIds: readonly string[];
    }[],
  ) {}
}

export class SessionTransparencePropositionPrioritiesUpdated {
  constructor(
    readonly sessionId: string,
    readonly propositionId: string,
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
    readonly posteStartDate: DateOnly | null,
    readonly lolfiSessionId: number | null,
  ) {}
}

export class LodamSessionTransparencePropositionsCreated {
  constructor(
    readonly sessionId: string,
    readonly propositions: readonly LodamTransparencePropositionEntity[],
  ) {}
}

export class SessionTransparenceLolfiPropositionsAssociated {
  constructor(
    readonly sessionId: string,
    readonly propositions: readonly LolfiTransparenceProposition[],
  ) {}
}

export class SessionTransparencePropositionsObservantsAnnoncesUpdated {
  constructor(
    readonly sessionId: string,
    readonly propositionObservantsAnnonces: readonly {
      id: string;
      observantsAnnonces: readonly string[];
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

export class SessionTransparencePropositionAttachmentAdded {
  constructor(
    readonly propositionId: string,
    readonly file: { id: string },
    readonly type: PropositionAttachmentTypeEnum,
  ) {}
}

export class SessionTransparencePropositionAttachmentRemoved {
  constructor(
    readonly propositionId: string,
    readonly fileId: string,
  ) {}
}

export class SessionTransparencePropositionAttachmentRenamed {
  constructor(
    readonly propositionId: string,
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
      posteStartDate: DateOnly | null;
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

export class SessionTransparenceIssueDefined {
  constructor(
    readonly propositionId: string,
    readonly issue: IssuePropositionEnum | null,
    readonly comment: string | null,
  ) {}
}

export class SessionTransparenceAuditionScheduled {
  constructor(
    readonly sessionId: string,
    readonly propositionId: string,
    readonly auditionDateTime: { date: DateOnly; time: TimeOnly },
    readonly userId: string,
    readonly impersonatorId: string | null,
  ) {}
}

export class SessionTransparenceAuditionRequestDefined {
  constructor(
    readonly sessionId: string,
    readonly propositionId: string,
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
    readonly propositionId: string,
    readonly userId: string,
    readonly impersonatorId: string | null,
  ) {}
}

export class SessionTransparencePropositionMembreMemoWritten {
  constructor(
    readonly userId: string,
    readonly sessionId: string,
    readonly propositionId: string,
    readonly memo: string | null,
  ) {}
}

export class SessionTransparencePropositionMembresDeportesUpdated {
  constructor(
    readonly sessionId: string,
    readonly changes: readonly {
      addedMembreIds: readonly string[];
      propositionId: string;
      removedMembreIds: readonly string[];
    }[],
    readonly authorId: string,
  ) {}
}

export class SessionTransparencePropositionAlertHidden {
  constructor(
    readonly sessionId: string,
    readonly propositionId: string,
  ) {}
}

export class SessionTransparencePropositionMissingEvaluationUpdated {
  constructor(
    readonly sessionId: string,
    readonly propositionId: string,
    readonly missingEvaluation: boolean,
  ) {}
}

export class SessionTransparencePropositionMissingEvaluationCommentUpdated {
  constructor(
    readonly sessionId: string,
    readonly propositionId: string,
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
  | LodamSessionTransparencePropositionsCreated
  | SessionTransparencePropositionAlertHidden
  | SessionTransparenceAuditionRequestDefined
  | SessionTransparenceAuditionScheduled
  | SessionTransparenceAuditionsPublished
  | SessionTransparenceAuditionUnScheduled
  | SessionTransparenceCommentWritten
  | SessionTransparencePropositionMembreMemoWritten
  | SessionTransparencePropositionMembresDeportesUpdated
  | SessionTransparencePropositionMissingEvaluationUpdated
  | SessionTransparencePropositionMissingEvaluationCommentUpdated
  | SessionTransparenceIssueDefined
  | SessionTransparenceLolfiPropositionsAssociated
  | SessionTransparenceAffectationVersionCreated
  | SessionTransparenceAffectationVersionPublished
  | SessionTransparenceAttachmentAdded
  | SessionTransparenceAttachmentRemoved
  | SessionTransparenceAttachmentRenamed
  | SessionTransparencePropositionAttachmentAdded
  | SessionTransparencePropositionAttachmentRemoved
  | SessionTransparencePropositionAttachmentRenamed
  | SessionTransparenceCreated
  | SessionTransparencePropositionPrioritiesUpdated
  | SessionTransparencePropositionRapporteursAffected
  | SessionTransparencePropositionsObservantsAnnoncesUpdated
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

/** a membre deactivated since keeps their place on a proposition, without being offered for other ones */
function isFormationMembreOrKept(
  membreId: string,
  formationMembreIds: ReadonlySet<string>,
  propositionMembreIds: ReadonlySet<string> | undefined,
): boolean {
  return formationMembreIds.has(membreId) || !!propositionMembreIds?.has(membreId);
}

export class SessionTransparenceAffectationHasUnassignableRapporteurs extends Error {
  constructor(
    readonly errors: readonly {
      deactivatedRapporteurs: readonly string[];
      propositionNumber: number;
      unknownRapporteurs: readonly string[];
    }[],
  ) {
    super(`Impossible d'affecter un membre inconnu ou désactivé`);
  }
}

export class UnknownPropositions extends Error {
  constructor(readonly unknownPropositionNumbers: number[]) {
    super(unknownPropositionNumbers.length > 1 ? `Dossiers inconnus` : 'Dossier inconnu');
  }
}

export class CantUpdatePropositions extends Error {
  constructor(readonly propositionIds: Set<string>) {
    super();
  }
}

export class PropositionsNotFound extends Error {
  constructor(readonly propositionIds: Set<string>) {
    super();
  }
}

export class SessionTransparenceIsNotDeletable extends Error {
  constructor(readonly sessionId: string) {
    super();
  }
}

export class SessionTransparenceIsNotArchivable extends Error {
  constructor(readonly remainingPropositionsCount: number) {
    super();
  }
}

export class SessionTransparenceIsArchived extends Error {
  constructor(readonly sessionId: string) {
    super();
  }
}

export class CannotScheduleAuditionOnProposition extends Error {
  constructor(readonly propositionId: string) {
    super();
  }
}

export class UnrequestedAuditionCannotBeScheduled extends Error {
  constructor(readonly propositionId: string) {
    super();
  }
}

export class PosteAuditionCannotBeDismissed extends Error {
  constructor(readonly propositionId: string) {
    super();
  }
}

export class MembreMemoNotAllowed extends Error {
  constructor(readonly propositionId: string) {
    super();
  }
}

export class SessionTransparence {
  private constructor(
    readonly id: string,
    readonly formation: FormationEnum,
    readonly version: SessionTransparenceAffectationVersion | null,
    private propositions: Map<
      string,
      {
        auditionRequired: boolean;
        canScheduleAudition: boolean;
        canUpdate: boolean;
        posteRequiresAudition: boolean;
      }
    >,
  ) {}

  static from(props: {
    formation: FormationEnum;
    id: string;
    propositions: readonly PropositionSnapshot[];
    version: SessionTransparenceAffectationVersion | null;
  }) {
    const propositions = new Map(
      props.propositions.map(
        (proposition) =>
          [
            proposition.id,
            {
              auditionRequired: proposition.auditionRequired,
              canScheduleAudition: policies.canScheduleAudition(proposition, { isArchived: false }),
              canUpdate: !policies.propositionLock(proposition, { isArchived: false }),
              posteRequiresAudition: proposition.posteRequiresAudition,
            },
          ] as const,
      ),
    );

    return new SessionTransparence(props.id, props.formation, props.version, propositions);
  }

  static create(command: {
    date: DateOnly;
    dueDate: DateOnly | null;
    formation: FormationEnum;
    lolfiSessionId: number | null;
    name: string;
    observationClosingDate: DateOnly | null;
    posteStartDate: DateOnly | null;
    typeDeSaisine: 'TRANSPARENCE_GDS';
  }): SessionTransparence {
    const session = SessionTransparence.from({
      formation: command.formation,
      id: makeId('NominationSessionId'),
      propositions: [],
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
        command.posteStartDate,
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
    const propositionEntities: LodamTransparencePropositionEntity[] = [];
    const unassignableRapporteurs: {
      deactivatedRapporteurs: string[];
      propositionNumber: number;
      unknownRapporteurs: string[];
    }[] = [];
    const affectations: {
      propositionId: string;
      rapporteurIds: readonly string[];
    }[] = [];

    for (const proposition of command.propositions) {
      const rapporteurIds: string[] = [];
      const propositionUnknownRapporteurs: string[] = [];
      const propositionDeactivatedRapporteurs: string[] = [];

      for (const rapporteur of proposition.rapporteurs) {
        const membre = membrePerFullName.get(rapporteur.toLowerCase());

        if (!membre) propositionUnknownRapporteurs.push(rapporteur);
        else if (membre.status === 'DEACTIVATED') propositionDeactivatedRapporteurs.push(rapporteur);
        else rapporteurIds.push(membre.id);
      }

      if (propositionUnknownRapporteurs.length || propositionDeactivatedRapporteurs.length) {
        unassignableRapporteurs.push({
          deactivatedRapporteurs: propositionDeactivatedRapporteurs,
          propositionNumber: proposition.propositionNumber,
          unknownRapporteurs: propositionUnknownRapporteurs,
        });
      } else {
        const propositionId = makeId('PropositionId');
        propositionEntities.push({ ...proposition, id: propositionId });

        if (rapporteurIds.length > 0) {
          affectations.push({ propositionId, rapporteurIds });
        }
      }
    }

    if (unassignableRapporteurs.length) {
      throw new SessionTransparenceAffectationHasUnassignableRapporteurs(unassignableRapporteurs);
    }

    session.propositions = new Map(
      propositionEntities.map(
        (x) =>
          [
            x.id,
            {
              auditionRequired: false,
              canScheduleAudition: true,
              canUpdate: true,
              posteRequiresAudition: false,
            },
          ] as const,
      ),
    );

    session.#messages.push(new LodamSessionTransparencePropositionsCreated(session.id, propositionEntities));

    if (affectations.length > 0) {
      session.affectPropositionRapporteurs({
        affectations,
        authorId: null,
        formationMembreIds: new Set(command.formationMembres.map(({ id }) => id)),
        // the magistrat is identified when the propositions are inserted: an imported rapporteur who excluded
        // them stays in place with a warning, like one who excludes them afterwards
        magistratExcludedMembreIdsByProposition: new Map(),
        // nobody can be déporté on a session that does not exist yet
        membreDeporteIdsByProposition: new Map(),
      });
    }

    return session;
  }

  associateLolfiPropositions(command: { propositions: readonly LolfiTransparenceProposition[] }): void {
    this.#messages.push(new SessionTransparenceLolfiPropositionsAssociated(this.id, command.propositions));
  }

  setPropositionPriority(props: { priorities: PriorityEnum[]; propositionId: string }) {
    this.assertsCanUpdatePropositions(props.propositionId);

    this.#messages.push(
      new SessionTransparencePropositionPrioritiesUpdated(this.id, props.propositionId, props.priorities),
    );
  }

  affectPropositionRapporteurs(command: {
    affectations: readonly {
      propositionId: string;
      rapporteurIds: readonly string[];
    }[];
    assignedRapporteurIds?: ReadonlyMap<string, ReadonlySet<string>>;
    authorId: string | null;
    formationMembreIds: Set<string>;
    magistratExcludedMembreIdsByProposition: ReadonlyMap<string, ReadonlySet<string>>;
    membreDeporteIdsByProposition: ReadonlyMap<string, ReadonlySet<string>>;
  }) {
    this.assertsCanUpdatePropositions(...command.affectations.map(({ propositionId }) => propositionId));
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

    const allRapporteursAreFormationMembres = command.affectations.every(({ propositionId, rapporteurIds }) =>
      rapporteurIds.every((rapporteurId) =>
        isFormationMembreOrKept(
          rapporteurId,
          command.formationMembreIds,
          command.assignedRapporteurIds?.get(propositionId),
        ),
      ),
    );

    if (!allRapporteursAreFormationMembres) {
      throw new NonFormationMembreDefinedAsRapporteur();
    }

    this.#messages.push(
      new SessionTransparencePropositionRapporteursAffected(this.id, versionId ?? null, command.affectations),
    );
  }

  publishAffectationVersion(props: { userId: string }) {
    if (this.version && !this.version.isDraft) return;

    this.#messages.push(
      new SessionTransparenceAffectationVersionPublished(this.id, this.version?.id, props.userId),
    );
  }

  autoAffectPropositionRapporteurs(command: {
    authorId: string;
    autoAffectations: AutoAffectations;
    formationMembreIds: Set<string>;
  }) {
    const affectations = command.autoAffectations.distribute();
    this.affectPropositionRapporteurs({
      affectations,
      authorId: command.authorId,
      formationMembreIds: command.formationMembreIds,
      magistratExcludedMembreIdsByProposition:
        command.autoAffectations.magistratExcludedMembreIdsByProposition,
      membreDeporteIdsByProposition: command.autoAffectations.membreDeporteIdsByProposition,
    });
  }

  updatePropositionObservantsAnnonces(command: {
    existingPropositions: readonly { id: string; propositionNumber: number }[];
    propositions: readonly { observantsAnnonces: string[]; propositionNumber: number }[];
  }): void {
    const existingPropositions = new Map(
      command.existingPropositions.map((x) => [x.propositionNumber, x.id] as const),
    );

    const propositions = command.propositions.map((proposition) => {
      const existingId = existingPropositions.get(proposition.propositionNumber);
      return existingId
        ? { id: existingId, observantsAnnonces: proposition.observantsAnnonces }
        : proposition;
    });

    const [knownPropositions, unknownPropositions] = partition(
      propositions,
      (proposition): proposition is { id: string; observantsAnnonces: string[] } =>
        'id' in proposition && isDefined(proposition.id),
    );

    if (unknownPropositions.length > 0) {
      throw new UnknownPropositions(unknownPropositions.map(({ propositionNumber }) => propositionNumber));
    }

    this.assertsCanUpdatePropositions(...knownPropositions.map(({ id }) => id));
    this.#messages.push(
      new SessionTransparencePropositionsObservantsAnnoncesUpdated(this.id, knownPropositions),
    );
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
    posteStartDate: DateOnly | null;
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

  defineIssueProposition(command: { issue: IssueProposition | null; propositionId: string }) {
    this.assertsCanUpdatePropositions(command.propositionId);

    this.#messages.push(
      new SessionTransparenceIssueDefined(
        command.propositionId,
        command.issue?.issue ?? null,
        command.issue?.comment ?? null,
      ),
    );
  }

  unscheduleAudition(command: { impersonatorId: string | null; propositionId: string; userId: string }) {
    this.#messages.push(
      new SessionTransparenceAuditionUnScheduled(
        this.id,
        command.propositionId,
        command.userId,
        command.impersonatorId,
      ),
    );
  }

  defineAuditionRequest(command: {
    impersonatorId: string | null;
    propositionId: string;
    requested: boolean;
    userId: string;
  }) {
    this.assertsCanScheduleAudition(command.propositionId);
    if (!command.requested && this.propositions.get(command.propositionId)?.posteRequiresAudition) {
      throw new PosteAuditionCannotBeDismissed(command.propositionId);
    }

    this.#messages.push(
      new SessionTransparenceAuditionRequestDefined(
        this.id,
        command.propositionId,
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
    propositionId: string;
    userId: string;
  }) {
    this.assertsCanScheduleAudition(command.propositionId);
    // a date only comes once the audition is planned, by the poste or the secretariat
    if (!this.propositions.get(command.propositionId)?.auditionRequired) {
      throw new UnrequestedAuditionCannotBeScheduled(command.propositionId);
    }

    this.#messages.push(
      new SessionTransparenceAuditionScheduled(
        this.id,
        command.propositionId,
        command.auditionDateTime,
        command.userId,
        command.impersonatorId,
      ),
    );
  }

  writePropositionMembreMemo(command: {
    memo: string;
    propositionId: string;
    rapporteurIds: readonly string[];
    user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum };
  }) {
    if (
      !this.propositions.has(command.propositionId) ||
      policies.membreMemoVisibility(command, command.user) !== 'VISIBLE'
    ) {
      throw new MembreMemoNotAllowed(command.propositionId);
    }

    this.#messages.push(
      new SessionTransparencePropositionMembreMemoWritten(
        command.user.id,
        this.id,
        command.propositionId,
        command.memo.trim() || null,
      ),
    );
  }

  updateMissingEvaluation(command: { propositionId: string; missingEvaluation: boolean }) {
    this.assertsCanUpdatePropositions(command.propositionId);

    this.#messages.push(
      new SessionTransparencePropositionMissingEvaluationUpdated(
        this.id,
        command.propositionId,
        command.missingEvaluation,
      ),
    );

    if (!command.missingEvaluation) {
      this.#messages.push(
        new SessionTransparencePropositionMissingEvaluationCommentUpdated(
          this.id,
          command.propositionId,
          null,
        ),
      );
    }
  }

  updateMissingEvaluationComment(command: { propositionId: string; comment: string | null }) {
    this.assertsCanUpdatePropositions(command.propositionId);

    this.#messages.push(
      new SessionTransparencePropositionMissingEvaluationCommentUpdated(
        this.id,
        command.propositionId,
        command.comment,
      ),
    );
  }

  updateMembresDeportes(command: {
    authorId: string;
    deports: readonly { membreIds: readonly string[]; propositionId: string }[];
    formationMembreIds: ReadonlySet<string>;
    membreDeporteIdsByProposition: ReadonlyMap<string, ReadonlySet<string>>;
    rapporteursByProposition: ReadonlyMap<string, PropositionRapporteurs>;
  }) {
    this.assertsCanUpdatePropositions(...command.deports.map(({ propositionId }) => propositionId));

    const deports = command.deports.map(({ membreIds, propositionId }) => ({
      membreIds: [...new Set(membreIds)],
      propositionId,
    }));
    const allDeportesAreFormationMembres = deports.every(({ membreIds, propositionId }) =>
      membreIds.every((id) =>
        isFormationMembreOrKept(
          id,
          command.formationMembreIds,
          command.membreDeporteIdsByProposition.get(propositionId),
        ),
      ),
    );
    if (!allDeportesAreFormationMembres) throw new NonFormationMembreDeporte();

    const changes = deports
      .map(({ membreIds, propositionId }) => {
        const formerMembreIds = command.membreDeporteIdsByProposition.get(propositionId) ?? new Set<string>();
        return {
          addedMembreIds: membreIds.filter((id) => !formerMembreIds.has(id)),
          propositionId,
          removedMembreIds: [...formerMembreIds.difference(new Set(membreIds))],
        };
      })
      .filter(
        ({ addedMembreIds, removedMembreIds }) => addedMembreIds.length > 0 || removedMembreIds.length > 0,
      );
    const addsARapporteur = changes.some(({ addedMembreIds, propositionId }) => {
      const rapporteurs = command.rapporteursByProposition.get(propositionId);
      if (!rapporteurs) return false;
      const nonDeportableIds = new Set(nonDeportableMembres(rapporteurs).map(({ id }) => id));
      return addedMembreIds.some((id) => nonDeportableIds.has(id));
    });
    if (addsARapporteur) throw new RapporteurDeporte();
    if (changes.length === 0) return;

    this.#messages.push(
      new SessionTransparencePropositionMembresDeportesUpdated(this.id, changes, command.authorId),
    );
  }

  hideAlert(command: { propositionId: string }) {
    this.assertsCanUpdatePropositions(command.propositionId);

    this.#messages.push(new SessionTransparencePropositionAlertHidden(this.id, command.propositionId));
  }

  addPropositionAttachments(command: {
    files: { id: string }[];
    propositionId: string;
    type: PropositionAttachmentTypeEnum;
  }) {
    this.assertsCanUpdatePropositions(command.propositionId);

    for (const file of command.files) {
      this.#messages.push(
        new SessionTransparencePropositionAttachmentAdded(command.propositionId, file, command.type),
      );
    }
  }

  removePropositionAttachment(command: { propositionId: string; fileId: string }) {
    this.assertsCanUpdatePropositions(command.propositionId);

    this.#messages.push(
      new SessionTransparencePropositionAttachmentRemoved(command.propositionId, command.fileId),
    );
  }

  renamePropositionAttachment(command: { fileId: string; name: string; propositionId: string }) {
    this.assertsCanUpdatePropositions(command.propositionId);

    this.#messages.push(
      new SessionTransparencePropositionAttachmentRenamed(
        command.propositionId,
        command.fileId,
        command.name,
      ),
    );
  }

  validate(command: { userId: string | null }): void {
    this.#messages.push(new SessionTransparenceValidated(this.id, command.userId));
  }

  archive(command: { userId: string; remainingPropositionsCount: number }): void {
    if (command.remainingPropositionsCount > 0) {
      throw new SessionTransparenceIsNotArchivable(command.remainingPropositionsCount);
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

  private assertsCanScheduleAudition(propositionId: string): void {
    this.assertsCanUpdatePropositions(propositionId);

    if (!this.propositions.get(propositionId)?.canScheduleAudition) {
      throw new CannotScheduleAuditionOnProposition(propositionId);
    }
  }

  private assertsNoRefusedRapporteur(command: {
    affectations: readonly { propositionId: string; rapporteurIds: readonly string[] }[];
    assignedRapporteurIds?: ReadonlyMap<string, ReadonlySet<string>>;
    magistratExcludedMembreIdsByProposition: ReadonlyMap<string, ReadonlySet<string>>;
    membreDeporteIdsByProposition: ReadonlyMap<string, ReadonlySet<string>>;
  }): void {
    const refused = command.affectations.flatMap(({ propositionId, rapporteurIds }) =>
      refusedRapporteurs({
        assignedIds: command.assignedRapporteurIds?.get(propositionId) ?? new Set(),
        deporteIds: command.membreDeporteIdsByProposition.get(propositionId) ?? new Set(),
        magistratExcludedIds: command.magistratExcludedMembreIdsByProposition.get(propositionId) ?? new Set(),
        rapporteurIds,
      }),
    );
    if (refused.some(({ reason }) => reason === 'DEPORTE')) throw new MembreDeporteAffected();
    if (refused.length > 0) throw new MagistratExcludedMembreAffected();
  }

  private assertsCanUpdatePropositions(...propositionIds: readonly string[]): void {
    const unknownIds = new Set<string>();
    const nonUpdatableIds = new Set<string>();
    for (const id of propositionIds) {
      const proposition = this.propositions.get(id);
      if (!proposition) unknownIds.add(id);
      else if (!proposition.canUpdate) nonUpdatableIds.add(id);
    }

    if (unknownIds.size) throw new PropositionsNotFound(unknownIds);
    if (nonUpdatableIds.size) {
      throw new CantUpdatePropositions(nonUpdatableIds);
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
  formation: FormationEnum;
  formationMembres: readonly { id: string; fullName: string; status: UserStatus }[];
  name: string;
  observationClosingDate: DateOnly;
  posteStartDate: DateOnly | null;
  propositions: readonly LodamTransparenceProposition[];
  typeDeSaisine: 'TRANSPARENCE_GDS';
  userId: string | null;
};
