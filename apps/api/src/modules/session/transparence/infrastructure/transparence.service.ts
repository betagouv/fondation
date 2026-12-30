import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable, Logger, NotFoundException, StreamableFile } from '@nestjs/common';
import * as Sentry from '@sentry/node';

import { Prisma } from '../../../../generated/prisma/client';
import { lockSessionRawQuery } from '../../../../generated/prisma/sql';
import type { AuditionSchedule } from '../../../../utils/audition-schedule';
import { DateOnly } from '../../../../utils/date-only';
import { isDefined } from '../../../../utils/is-defined';
import { TimeOnly } from '../../../../utils/time-only';
import { DocsService } from '../../../docs/docs.service';
import { Clock } from '../../../framework/clock';
import { Db } from '../../../framework/database';
import { Pagination } from '../../../framework/pagination';
import { Sortable } from '../../../framework/sorting';
import { MembresService } from '../../../membres';
import { FormationEnum } from '../../../shared/formation.enum';
import type { Impersonation } from '../../../shared/policies/personal-content.policies';
import * as policies from '../../../shared/policies/proposition.policies';
import { canReadSession } from '../../../shared/policies/session.policies';
import { PriorityEnum } from '../../../shared/priority.enum';
import { PropositionAttachmentTypeEnum } from '../../../shared/proposition-attachment-type.enum';
import { PropositionOutcome, PropositionOutcomeEnum } from '../../../shared/proposition-outcome.enum';
import type { PublicationStatus } from '../../../shared/publication-status.enum';
import { roleToFormation, type RoleEnum } from '../../../shared/role.enum';
import { TypeDeSaisineEnum } from '../../../shared/type-de-saisine.enum';
import { SessionTransparence } from '../domain/session-transparence';
import { LodamTransparenceProposition } from '../domain/transparence-proposition';

import { ListPropositionsQueryDto, type UpdatedMembresDeportesDto } from './dtos/proposition.dto';
import { CountedSessionAuditionsDto, ListedSessionAuditionsDto } from './dtos/session-audition.dto';
import {
  ListArchivedSessionsQueryDto,
  ListGdsNominationSessionsQueryDto,
} from './dtos/transparence-session.dto';
import { AffectationVersionFinder, OptionalAffectationVersion } from './finders/affectation-version.finder';
import { AuditionPublicationFinder } from './finders/audition-publication.finder';
import { AuditionsSeenFinder, type SeenAudition } from './finders/auditions-seen.finder';
import { AutoAffectationsFinder } from './finders/auto-affectations.finder';
import {
  type HydratedProposition,
  type FoundProposition,
  HydratedPropositionsFinder,
  type MagistratProposition,
} from './finders/hydrated-propositions.finder';
import { LolfiNominationSessionFinder } from './finders/lolfi-nomination-session.finder';
import { MagistratExcludedMembresFinder } from './finders/magistrat-excluded-membres.finder';
import { MembresDeportesFinder } from './finders/membres-deportes.finder';
import { PropositionOutcomesFinder } from './finders/proposition-outcomes.finder';
import { type PropositionProgress, PropositionsProgressFinder } from './finders/propositions-progress.finder';
import { PropositionsRestitueesFinder } from './finders/propositions-restituees.finder';
import { RapporteursAffectationFinder } from './finders/rapporteurs-affectation.finder';
import { type FoundLabel, SessionLabelsFinder } from './finders/session-labels.finder';
import { type SessionStatus, SessionStatusesFinder } from './finders/session-statuses.finder';
import { SessionsRestitueesFinder } from './finders/sessions-restituees.finder';
import { SynchronisedLolfiSessionsFinder } from './finders/synchronised-lolfi-sessions.finder';
import { TransparencePropositionsFinder } from './finders/transparence-propositions.finder';
import {
  type FoundNominationSession,
  NominationSessionFinder,
  type NominationSessionState,
} from './finders/transparence-session.finder';
import {
  CountPropositionsByStatusQuery,
  PropositionsStatusCountDto,
} from './queries/count-propositions-by-status.query';
import { CountSessionAuditionsQuery } from './queries/count-session-auditions.query';
import {
  CountedUnaffectedPropositionsDto,
  CountUnaffectedPropositionsQuery,
} from './queries/count-unaffected-propositions.query';
import {
  CountUsersNewSessionsDto,
  CountUsersNewSessionsQuery,
} from './queries/count-users-new-sessions.query';
import {
  DetailAffectationHistoryQuery,
  DetailedAffectationHistoryDto,
} from './queries/detail-affectation-history.query';
import {
  DetailAuditionsPublicationQuery,
  DetailedAuditionsPublicationDto,
} from './queries/detail-auditions-publication.query';
import {
  type DetailedNominationSessionAttachmentDto,
  DetailNominationSessionAttachmentQuery,
} from './queries/detail-nomination-session-attachment.query';
import {
  type DetailedNominationSessionDto,
  DetailNominationSessionQuery,
} from './queries/detail-nomination-session.query';
import {
  type DetailedPropositionAttachmentDto,
  DetailPropositionAttachmentQuery,
} from './queries/detail-proposition-attachment.query';
import {
  DetailedPropositionAuditionHistoryDto,
  DetailPropositionAuditionHistoryQuery,
} from './queries/detail-proposition-audition-history.query';
import {
  type DetailedSessionCommentDto,
  DetailSessionCommentQuery,
} from './queries/detail-session-comment.query';
import { GetLolfiMagistratUrlQuery, LolfiMagistratUrlDto } from './queries/get-lolfi-magistrat-url.query';
import {
  InternalFindDocsPropositionsQuery,
  InternalFoundOrdreDuJourPropositions,
} from './queries/internal-find-docs-propositions.query';
import { InternalListMagistratPropositionsQuery } from './queries/internal-list-magistrat-propositions.query';
import {
  ListArchivedNominationSessionsQuery,
  ListedArchivedNominationSessionsDto,
} from './queries/list-archived-nomination-sessions.query';
import {
  ListCurrentlyAffectedRapporteursQuery,
  ListedCurrentlyAffectedRapporteursDto,
} from './queries/list-currently-affected-rapporteurs.query';
import { ListMembreSessionsQuery, type ListedMembreSessionsDto } from './queries/list-membre-sessions.query';
import { ListMissingEvaluationsAsExcelQuery } from './queries/list-missing-evaluations-as-excel.query';
import {
  type ListedNominationSessionAttachmentDto,
  ListNominationSessionAttachmentsQuery,
} from './queries/list-nomination-session-attachments.query';
import {
  ListedNominationSessionsDto,
  ListNominationSessionsQuery,
} from './queries/list-nomination-sessions.query';
import {
  type ListedPropositionAttachmentDto,
  ListPropositionAttachmentsQuery,
} from './queries/list-proposition-attachments.query';
import { ListPropositionsAsExcelQuery } from './queries/list-propositions-as-excel.query';
import {
  type DetailedPropositionDto,
  ListPropositionsQuery,
  type PaginatedPropositions,
} from './queries/list-propositions.query';
import { ListSessionAuditionsAsExcelQuery } from './queries/list-session-auditions-as-excel.query';
import { ListSessionAuditionsQuery } from './queries/list-session-auditions.query';
import { SessionTransparenceRepository } from './repositories/session-transparence.repository';

@Injectable()
export class TransparenceService {
  private readonly logger = new Logger(TransparenceService.name);
  constructor(
    private readonly membres: MembresService,
    private readonly auditionPublications: AuditionPublicationFinder,
    private readonly auditionsSeen: AuditionsSeenFinder,
    private readonly autoAffectationsFinder: AutoAffectationsFinder,
    private readonly detailAuditionsPublicationQuery: DetailAuditionsPublicationQuery,
    private readonly detailPropositionAuditionHistoryQuery: DetailPropositionAuditionHistoryQuery,
    private readonly detailPropositionAttachmentQuery: DetailPropositionAttachmentQuery,
    private readonly detailAffectationHistoryQuery: DetailAffectationHistoryQuery,
    private readonly detailNominationSessionAttachmentQuery: DetailNominationSessionAttachmentQuery,
    private readonly detailNominationSessionQuery: DetailNominationSessionQuery,
    private readonly detailSessionCommentQuery: DetailSessionCommentQuery,
    private readonly getLolfiMagistratUrlQuery: GetLolfiMagistratUrlQuery,
    private readonly hydratedPropositions: HydratedPropositionsFinder,
    private readonly internalListMagistratPropositionsQuery: InternalListMagistratPropositionsQuery,
    private readonly listMembreSessionsQuery: ListMembreSessionsQuery,
    private readonly internalFindPropositionsQuery: InternalFindDocsPropositionsQuery,
    private readonly listPropositionAttachmentsQuery: ListPropositionAttachmentsQuery,
    private readonly listPropositionsQuery: ListPropositionsQuery,
    private readonly listNominationSessionAttachmentsQuery: ListNominationSessionAttachmentsQuery,
    private readonly listNominationSessionsQuery: ListNominationSessionsQuery,
    private readonly listArchivedNominationSessionsQuery: ListArchivedNominationSessionsQuery,
    private readonly nominationSessionPropositionFinder: TransparencePropositionsFinder,
    private readonly nominationSessionRepository: SessionTransparenceRepository,
    private readonly membresDeportesFinder: MembresDeportesFinder,
    private readonly magistratExcludedMembresFinder: MagistratExcludedMembresFinder,
    private readonly listCurrentlyAffectedRapporteursQuery: ListCurrentlyAffectedRapporteursQuery,
    private readonly countUnaffectedPropositionsQuery: CountUnaffectedPropositionsQuery,
    private readonly countPropositionsByStatusQuery: CountPropositionsByStatusQuery,
    private readonly countUsersNewSessionsQuery: CountUsersNewSessionsQuery,
    private readonly countSessionAuditionsQuery: CountSessionAuditionsQuery,
    private readonly listMissingEvaluationsAsExcelQuery: ListMissingEvaluationsAsExcelQuery,
    private readonly listSessionAuditionsAsExcelQuery: ListSessionAuditionsAsExcelQuery,
    private readonly listSessionAuditionsQuery: ListSessionAuditionsQuery,
    private readonly listPropositionsAsExcelQuery: ListPropositionsAsExcelQuery,
    private readonly lolfiNominationSessionFinder: LolfiNominationSessionFinder,
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly versions: AffectationVersionFinder,
    private readonly sessionsFinder: NominationSessionFinder,
    private readonly propositionOutcomesFinder: PropositionOutcomesFinder,
    private readonly propositionsProgressFinder: PropositionsProgressFinder,
    private readonly synchronisedLolfiSessionsFinder: SynchronisedLolfiSessionsFinder,
    private readonly propositionsRestituees: PropositionsRestitueesFinder,
    private readonly sessionsRestitueesFinder: SessionsRestitueesFinder,
    private readonly rapporteursAffectation: RapporteursAffectationFinder,
    private readonly sessionLabels: SessionLabelsFinder,
    private readonly sessionStatuses: SessionStatusesFinder,

    @Inject(forwardRef(() => DocsService))
    private readonly docs: DocsService,
  ) {}

  /** @internal */
  internalFindSeenPropositionAudition(query: {
    propositionId: string;
    role: RoleEnum;
  }): Promise<SeenAudition> {
    return this.auditionsSeen.findProposition(query);
  }

  /** @internal */
  internalFindSeenObservantAuditions(query: {
    magistratIds: readonly string[];
    role: RoleEnum;
    sessionId: string;
  }): Promise<Map<string, AuditionSchedule>> {
    return this.auditionsSeen.findObservants(query);
  }

  /** @internal */
  internalFindAuditionStates(query: {
    propositionIds: readonly string[];
    sessionId: string;
  }): Promise<{ allowsAudition: boolean; isLocked: boolean }[]> {
    // an empty set would load every proposition of the session
    if (!query.propositionIds.length) return Promise.resolve([]);

    return this.nominationSessionPropositionFinder
      .findSnapshots({ propositionIds: new Set(query.propositionIds), sessionId: query.sessionId })
      .then((propositions) =>
        propositions.map((proposition) => ({
          allowsAudition: policies.canScheduleAudition(proposition, { isArchived: false }),
          isLocked: !!policies.propositionLock(proposition, { isArchived: false }),
        })),
      );
  }

  /** @internal a proposition figée keeps the attachments of its observations and of its synthèse as they are */
  async internalIsPropositionLocked(query: { propositionId: string }): Promise<boolean> {
    const restitue = await this.propositionsRestituees.find({
      propositionIds: new Set([query.propositionId]),
    });

    return !!policies.propositionLock(
      { isRestitue: restitue.has(query.propositionId) },
      { isArchived: false },
    );
  }

  /** @internal */
  internalFindRapporteursAffectation(query: {
    propositionId: string;
    sessionId: string;
  }): Promise<{ isLocked: boolean; rapporteursCount: number }> {
    return this.rapporteursAffectation.find(query);
  }

  listMembreSessions(query: {
    typeDeSaisine: TypeDeSaisineEnum;
    user: { id: string; role: RoleEnum };
  }): Promise<ListedMembreSessionsDto> {
    return this.listMembreSessionsQuery.handle(query);
  }

  /** @internal */
  async assertMembreSessionExists(query: {
    sessionId: string;
    typeDeSaisine: TypeDeSaisineEnum;
    user: { role: RoleEnum };
  }): Promise<void> {
    const session = await this.db.tx.session.findFirst({
      select: { formation: true } satisfies Prisma.SessionSelect,
      where: { deletedAt: null, id: query.sessionId, typeDeSaisine: query.typeDeSaisine },
    });
    if (!session || !canReadSession(session, query.user)) throw new NotFoundException();
  }

  @Transactional()
  async affectRapporteurs(command: {
    affectations: readonly { propositionId: string; rapporteurIds: readonly string[] }[];
    authorId: string;
    sessionId: string;
  }): Promise<void> {
    await this.lockRapporteursAndDeports(command.sessionId);
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      propositionIds: new Set(command.affectations.map(({ propositionId }) => propositionId)),
    });

    const membreIds = Array.from(
      new Set(command.affectations.flatMap((affectation) => affectation.rapporteurIds)),
    );

    const formationMembreIds = await this.membres
      .findMembres({ formation: session.formation, ids: membreIds })
      .then((ids) => new Set(ids));

    const propositionIds = new Set(command.affectations.map(({ propositionId }) => propositionId));
    const assignedRapporteurIds = await this.rapporteursAffectation.findAssigned({
      propositionIds: [...propositionIds],
      sessionId: command.sessionId,
    });
    const membreDeporteIdsByProposition = await this.membresDeportesFinder.findIds({ propositionIds });

    session.affectPropositionRapporteurs({
      ...command,
      assignedRapporteurIds,
      formationMembreIds,
      magistratExcludedMembreIdsByProposition: await this.magistratExcludedMembresFinder.findIds({
        propositionIds,
      }),
      membreDeporteIdsByProposition,
    });

    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async updatePropositionsPriorities(command: {
    items: readonly { priorities: PriorityEnum[]; propositionId: string }[];
    sessionId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      propositionIds: new Set(command.items.map(({ propositionId }) => propositionId)),
    });

    for (const item of command.items) session.setPropositionPriority(item);

    await this.nominationSessionRepository.persist(session);
  }

  async listPropositions(query: {
    filters: {
      missingEvaluation: boolean | undefined;
      outcomes: readonly (PropositionOutcomeEnum | null)[];
      priorities: readonly (PriorityEnum | null)[];
      propositionIds: readonly string[] | undefined;
      rapporteurIds: readonly (string | null)[];
      search: string | null;
    };
    pagination: Pagination;
    sessionId: string;
    sorting: Sortable<ListPropositionsQueryDto>;
    user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum };
  }): Promise<PaginatedPropositions> {
    return this.listPropositionsQuery.handle(query);
  }

  async detailProposition(query: {
    propositionId: string;
    sessionId: string;
    user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum };
  }): Promise<DetailedPropositionDto> {
    const proposition = await this.listPropositionsQuery.detail(query);
    if (!proposition) throw new NotFoundException();

    return proposition;
  }

  detailAffectationHistory(query: { sessionId: string }): Promise<DetailedAffectationHistoryDto> {
    return this.detailAffectationHistoryQuery.handle(query);
  }

  @Transactional()
  async publishNominationSessionAffectationsVersion(command: {
    sessionId: string;
    userId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId);
    session.publishAffectationVersion({ userId: command.userId });
    await this.docs.internalInvalidateDocs(await this.nominationSessionRepository.persist(session));
  }

  @Transactional()
  async autoAffectation(command: {
    authorId: string;
    excludedMembreIds: readonly string[] | undefined;
    propositionIds: readonly string[] | undefined;
    sessionId: string;
  }): Promise<void> {
    await this.lockRapporteursAndDeports(command.sessionId);
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      propositionIds: new Set(command.propositionIds),
    });

    const autoAffectations = await this.autoAffectationsFinder.find({
      excludedMembreIds: command.excludedMembreIds,
      propositionIds: command.propositionIds,
      sessionId: command.sessionId,
    });

    const formationMembreIds = await this.membres
      .findMembres({ formation: session.formation, ids: undefined })
      .then((ids) => new Set(ids));

    session.autoAffectPropositionRapporteurs({
      authorId: command.authorId,
      autoAffectations,
      formationMembreIds,
    });
    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async updatePropositionComment(command: {
    comment: string | null;
    impersonatorId: string | null;
    propositionId: string;
    sessionId: string;
    userId: string;
  }): Promise<void> {
    await this.db.tx.proposition.update({
      data: { comment: command.comment },
      where: {
        id: command.propositionId,
        sessionId: command.sessionId,
      },
    });

    await this.db.tx.propositionCommentVersion.create({
      data: {
        comment: command.comment,
        impersonatorId: command.impersonatorId,
        propositionId: command.propositionId,
        writtenAt: this.clock.now(),
        writtenBy: command.userId,
      },
    });
  }

  @Transactional()
  async updatePropositionMissingEvaluation(command: {
    missingEvaluation: boolean;
    propositionId: string;
    sessionId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      propositionIds: new Set([command.propositionId]),
    });

    session.updateMissingEvaluation({
      missingEvaluation: command.missingEvaluation,
      propositionId: command.propositionId,
    });

    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async updatePropositionMissingEvaluationComment(command: {
    comment: string | null;
    propositionId: string;
    sessionId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      propositionIds: new Set([command.propositionId]),
    });

    session.updateMissingEvaluationComment({
      comment: command.comment,
      propositionId: command.propositionId,
    });

    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async updatePropositionsMembresDeportes(command: {
    authorId: string;
    deports: readonly { membreIds: readonly string[]; propositionId: string }[];
    sessionId: string;
  }): Promise<void> {
    await this.lockRapporteursAndDeports(command.sessionId);
    const propositionIds = new Set(command.deports.map(({ propositionId }) => propositionId));
    const session = await this.nominationSessionRepository.find(command.sessionId, { propositionIds });

    const membreDeporteIdsByProposition = await this.membresDeportesFinder.findIds({ propositionIds });
    const formationMembreIds = await this.membres
      .findMembres({
        formation: session.formation,
        ids: [...new Set(command.deports.flatMap(({ membreIds }) => membreIds))],
      })
      .then((ids) => new Set(ids));

    session.updateMembresDeportes({
      authorId: command.authorId,
      deports: command.deports,
      formationMembreIds,
      membreDeporteIdsByProposition,
      rapporteursByProposition: await this.versions.findPublishedAndLatestRapporteurs({
        propositionIds: [...propositionIds],
      }),
    });
    await this.docs.internalInvalidateDocs(await this.nominationSessionRepository.persist(session));
  }

  @Transactional()
  async updateMembresDeportes(command: {
    authorId: string;
    membreIds: readonly string[];
    propositionId: string;
    sessionId: string;
  }): Promise<UpdatedMembresDeportesDto> {
    const { authorId, membreIds, propositionId, sessionId } = command;
    await this.updatePropositionsMembresDeportes({
      authorId,
      deports: [{ membreIds, propositionId }],
      sessionId,
    });

    const deports = await this.membresDeportesFinder.find({ propositionIds: new Set([propositionId]) });
    return { membresDeportes: deports.get(propositionId) ?? [] };
  }

  @Transactional()
  async publishAuditions(command: { impersonatorId: string | null; sessionId: string; userId: string }) {
    const session = await this.nominationSessionRepository.find(command.sessionId);
    session.publishAuditions({
      ...command,
      auditions: await this.auditionPublications.current(command),
      lastPublished: (await this.auditionPublications.last(command))?.auditions ?? null,
    });
    await this.nominationSessionRepository.persist(session);
  }

  detailPropositionAuditionHistory(query: {
    propositionId: string;
    sessionId: string;
  }): Promise<DetailedPropositionAuditionHistoryDto> {
    return this.detailPropositionAuditionHistoryQuery.handle(query);
  }

  detailAuditionsPublication(query: { sessionId: string }): Promise<DetailedAuditionsPublicationDto> {
    return this.detailAuditionsPublicationQuery.handle(query);
  }

  @Transactional()
  async updatePropositionAuditionRequest(command: {
    impersonatorId: string | null;
    propositionId: string;
    requested: boolean;
    sessionId: string;
    userId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      propositionIds: new Set([command.propositionId]),
    });
    session.defineAuditionRequest(command);
    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async updatePropositionAuditionDate(command: {
    auditionDateTime: { date: DateOnly; time: TimeOnly } | null;
    impersonatorId: string | null;
    propositionId: string;
    sessionId: string;
    userId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      propositionIds: new Set([command.propositionId]),
    });

    if (!isDefined(command.auditionDateTime)) {
      session.unscheduleAudition(command);
    } else {
      session.scheduleAudition({ ...command, auditionDateTime: command.auditionDateTime });
    }

    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async createNominationSessionFromLodam(command: {
    date: DateOnly;
    dueDate: DateOnly | null;
    formation: FormationEnum;
    name: string;
    observationClosingDate: DateOnly;
    posteStartDate: DateOnly | null;
    propositions: readonly LodamTransparenceProposition[];
    userId: string;
  }): Promise<{ id: string }> {
    const fullNames = command.propositions.flatMap(({ rapporteurs }) => rapporteurs);
    const membres = await this.membres.findMembresByFullName({
      formation: command.formation,
      fullNames,
    });

    const session = SessionTransparence.createLodamNominationTreeAndAffectMembres({
      ...command,
      formationMembres: membres,
      typeDeSaisine: 'TRANSPARENCE_GDS',
    });
    await this.nominationSessionRepository.persist(session);

    return { id: session.id };
  }

  @Transactional()
  async updateSessionPropositionObservers(command: {
    propositions: readonly LodamTransparenceProposition[];
    sessionId: string;
  }): Promise<void> {
    const existingPropositions = await this.nominationSessionPropositionFinder.bySessionAndPropositionNumber({
      propositionNumbers: command.propositions.map(({ propositionNumber }) => propositionNumber),
      sessionId: command.sessionId,
    });

    const session = await this.nominationSessionRepository.find(command.sessionId, {
      propositionIds: new Set(existingPropositions.map(({ id }) => id)),
    });

    session.updatePropositionObservers({
      existingPropositions,
      propositions: command.propositions,
    });
    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async addNominationSessionAttachments(command: {
    files: { id: string }[];
    sessionId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId);

    session.addAttachments({ files: command.files });
    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async removeNominationSessionAttachment(command: { fileId: string; sessionId: string }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId);

    session.removeAttachment({ fileId: command.fileId });
    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async renameNominationSessionAttachment(command: {
    fileId: string;
    name: string;
    sessionId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId);

    session.renameAttachment(command);
    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async addPropositionAttachments(command: {
    files: { id: string }[];
    propositionId: string;
    sessionId: string;
    type: PropositionAttachmentTypeEnum;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId);

    session.addPropositionAttachments({
      files: command.files,
      propositionId: command.propositionId,
      type: command.type,
    });
    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async removePropositionAttachment(command: {
    fileId: string;
    propositionId: string;
    sessionId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId);

    session.removePropositionAttachment({
      fileId: command.fileId,
      propositionId: command.propositionId,
    });
    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async renamePropositionAttachment(command: {
    fileId: string;
    name: string;
    propositionId: string;
    sessionId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      propositionIds: new Set([command.propositionId]),
    });

    session.renamePropositionAttachment(command);
    await this.nominationSessionRepository.persist(session);
  }

  listPropositionAttachments(query: {
    propositionId: string;
    role: RoleEnum;
    sessionId: string;
  }): Promise<ListedPropositionAttachmentDto> {
    return this.listPropositionAttachmentsQuery.handle(query);
  }

  detailPropositionAttachment(query: {
    fileId: string;
    propositionId: string;
    role: RoleEnum;
    sessionId: string;
  }): Promise<DetailedPropositionAttachmentDto> {
    return this.detailPropositionAttachmentQuery.handle(query);
  }

  listAttachments(query: {
    role: RoleEnum;
    sessionId: string;
  }): Promise<ListedNominationSessionAttachmentDto> {
    return this.listNominationSessionAttachmentsQuery.handle(query);
  }

  detailAttachment(query: {
    fileId: string;
    role: RoleEnum;
    sessionId: string;
  }): Promise<DetailedNominationSessionAttachmentDto> {
    return this.detailNominationSessionAttachmentQuery.handle(query);
  }

  details(query: { role: RoleEnum; sessionId: string }): Promise<DetailedNominationSessionDto> {
    return this.detailNominationSessionQuery.handle(query);
  }

  @Transactional()
  async update(command: {
    data: {
      date: DateOnly;
      dsjPresentationDate: DateOnly | null;
      dueDate: DateOnly | null;
      name: string;
      observationsClosingDate: DateOnly;
      posteStartDate: DateOnly | null;
    };
    sessionId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId);
    session.update(command.data);
    await this.docs.internalInvalidateDocs(await this.nominationSessionRepository.persist(session));
  }

  detailComment(query: { sessionId: string }): Promise<DetailedSessionCommentDto> {
    return this.detailSessionCommentQuery.handle(query);
  }

  @Transactional()
  async writeComment(command: {
    comment: string;
    impersonatorId: string | null;
    sessionId: string;
    userId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId);
    session.writeComment(command);
    await this.nominationSessionRepository.persist(session);
  }

  /** @internal */
  internalFindComments(query: { sessionIds: readonly string[] }): Promise<Map<string, string | null>> {
    return this.sessionsFinder.comments(query);
  }

  listArchivedSessions(query: {
    formations: readonly FormationEnum[] | undefined;
    pagination: Pagination;
    role: RoleEnum;
    search: string | null;
    sorting: Sortable<ListArchivedSessionsQueryDto>;
    typeDeSaisine: TypeDeSaisineEnum;
  }): Promise<ListedArchivedNominationSessionsDto> {
    return this.listArchivedNominationSessionsQuery.handle(query);
  }

  listNominationSessions(query: {
    formations: readonly FormationEnum[] | undefined;
    pagination: Pagination;
    search: string | null;
    sorting: Sortable<ListGdsNominationSessionsQueryDto>;
    typeDeSaisine: TypeDeSaisineEnum;
  }): Promise<ListedNominationSessionsDto> {
    return this.listNominationSessionsQuery.handle(query);
  }

  definePropositionOutcome(command: {
    comment: string | null;
    outcome: PropositionOutcomeEnum | null;
    propositionId: string;
    sessionId: string;
  }): Promise<void> {
    return this.definePropositionsOutcome({
      items: [{ comment: command.comment, propositionId: command.propositionId }],
      outcome: command.outcome,
      sessionId: command.sessionId,
    });
  }

  @Transactional()
  async definePropositionsOutcome(command: {
    items: readonly { comment: string | null; propositionId: string }[];
    outcome: PropositionOutcomeEnum | null;
    sessionId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      propositionIds: new Set(command.items.map(({ propositionId }) => propositionId)),
    });

    for (const { comment, propositionId } of command.items) {
      session.definePropositionOutcome({
        outcome: isDefined(command.outcome)
          ? PropositionOutcome.from({ comment, outcome: command.outcome })
          : null,
        propositionId,
      });
    }

    await this.docs.internalInvalidateDocs(await this.nominationSessionRepository.persist(session));
  }

  @Transactional()
  async writePropositionMembreMemo(command: {
    memo: string;
    propositionId: string;
    sessionId: string;
    user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum };
  }) {
    const { memo, propositionId, user } = command;
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      formation: roleToFormation(user.role),
      propositionIds: new Set([propositionId]),
    });
    const rapporteurs = await this.versions.findPublishedRapporteurs({
      propositionIds: [propositionId],
    });
    const rapporteurIds = (rapporteurs.get(propositionId) ?? []).map(({ id }) => id);

    session.writePropositionMembreMemo({ memo, propositionId, rapporteurIds, user });

    return this.nominationSessionRepository.persist(session);
  }

  getLolfiMagistratUrl(query: {
    propositionId: string;
    role: RoleEnum;
    sessionId: string;
  }): Promise<LolfiMagistratUrlDto> {
    return this.getLolfiMagistratUrlQuery.handle(query);
  }

  listCurrentlyAffectedRapporteurs(query: {
    role: RoleEnum;
    sessionId: string;
  }): Promise<ListedCurrentlyAffectedRapporteursDto> {
    return this.listCurrentlyAffectedRapporteursQuery.handle(query);
  }

  countUnaffectedPropositions(query: {
    propositionIds: readonly string[] | undefined;
    sessionId: string;
  }): Promise<CountedUnaffectedPropositionsDto> {
    return this.countUnaffectedPropositionsQuery.handle(query);
  }

  listPropositionsAsExcel(query: { sessionId: string }): Promise<StreamableFile> {
    return this.listPropositionsAsExcelQuery.handle(query);
  }

  countSessionAuditions(query: { role: RoleEnum; sessionId: string }): Promise<CountedSessionAuditionsDto> {
    return this.countSessionAuditionsQuery.handle(query);
  }

  listSessionAuditions(query: {
    filters: {
      rapporteurIds: readonly (string | null)[];
      search: string | null;
    };
    pagination: Pagination;
    role: RoleEnum;
    sessionId: string;
    sortBy: 'auditionDate' | null;
    sortDesc: boolean;
  }): Promise<ListedSessionAuditionsDto> {
    return this.listSessionAuditionsQuery.handle(query);
  }

  listSessionAuditionsAsExcel(query: { role: RoleEnum; sessionId: string }): Promise<StreamableFile> {
    return this.listSessionAuditionsAsExcelQuery.handle(query);
  }

  listMissingEvaluationsAsExcel(query: { sessionId: string }): Promise<StreamableFile> {
    return this.listMissingEvaluationsAsExcelQuery.handle(query);
  }

  countPropositionsByStatus(query: { sessionId: string }): Promise<PropositionsStatusCountDto> {
    return this.countPropositionsByStatusQuery.handle(query);
  }

  countUsersNewSessions(): Promise<CountUsersNewSessionsDto> {
    return this.countUsersNewSessionsQuery.handle();
  }

  @Transactional()
  async validateSession(command: { sessionId: string; userId: string }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId);
    session.validate({ userId: command.userId });
    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async hideAlert(command: { propositionId: string; sessionId: string }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId);
    session.hideAlert(command);
    await this.nominationSessionRepository.persist(session);
  }

  /** @internal */
  async internalIngestLolfiSessions(
    sessions: readonly { creationDate: DateOnly; id: number; name: string | null }[],
  ): Promise<void> {
    for (const session of sessions) {
      await this.db.withTransaction(Propagation.RequiresNew, async () => {
        const nominationSessions = await this.lolfiNominationSessionFinder.find(session).catch((error) => {
          Sentry.captureException(error);
          this.logger.error(`Error while retrieving lolfi sessions ${session.id}`, error);

          return [] as SessionTransparence[];
        });

        for (const nominationSession of nominationSessions) {
          await this.nominationSessionRepository.persist(nominationSession).catch((error) => {
            this.logger.error(
              `Error while persisting session LOLFI ${session.id}, formation: ${nominationSession.formation}`,
              error,
            );
            Sentry.captureException(error);
          });
        }
      });
    }
  }

  /** @internal */
  internalFindSynchronisedLolfiSessions(query: {
    lolfiSessionIds: readonly number[];
  }): Promise<Map<number, Set<FormationEnum>>> {
    return this.synchronisedLolfiSessionsFinder.find(query.lolfiSessionIds);
  }

  /** @internal */
  async internalFindPropositions(query: {
    ids?: readonly string[] | undefined;
    sessionId: string;
  }): Promise<InternalFoundOrdreDuJourPropositions> {
    return Sentry.startSpan({ name: 'fr.csm.fondation:sessions:internalFindOrdreDuJourPropositions' }, () =>
      this.internalFindPropositionsQuery.handle(query),
    );
  }

  /** @internal the given propositions the session holds, whether their magistrat is identified or not */
  internalFindSessionPropositionIds(query: {
    ids: readonly string[];
    sessionId: string;
  }): Promise<Set<string>> {
    return this.nominationSessionPropositionFinder.idsInSession(query);
  }

  /** @internal */
  internalGetSessionFormation(query: { sessionId: string }): Promise<FormationEnum> {
    return this.sessionsFinder.formation(query);
  }

  /** @internal */
  internalFindPropositionsProgress(query: {
    affectationVersionId: string;
    propositionIds: readonly string[];
  }): Promise<Map<string, PropositionProgress>> {
    return this.propositionsProgressFinder.find(query);
  }

  /** @internal */
  internalFindSessionPropositionOutcomes(query: {
    sessionId: string;
  }): Promise<Map<string, PropositionOutcomeEnum | null>> {
    return this.propositionOutcomesFinder.bySession(query);
  }

  /** @internal */
  internalCountAffectedRapporteurs(query: {
    sessionId: string;
    versionId: string | undefined;
  }): Promise<number> {
    return this.sessionsFinder.affectedRapporteursCount(query);
  }

  /** @internal */
  internalFindPropositionOutcomes(query: {
    propositionIds: ReadonlySet<string>;
  }): Promise<Map<string, PropositionOutcomeEnum | null>> {
    return this.propositionOutcomesFinder.find(query);
  }

  /** @internal */
  internalFindSessions(query: {
    sessionIds: readonly string[];
  }): Promise<Map<string, FoundNominationSession>> {
    return this.sessionsFinder.find(query);
  }

  /** @internal */
  internalFindSessionStatuses(query: { sessionIds: readonly string[] }): Promise<Map<string, SessionStatus>> {
    return this.sessionStatuses.find(query);
  }

  /** @internal the deleted sessions included, the most recent first */
  internalFindSessionLabels(query: { sessionIds: readonly string[] }): Promise<Map<string, FoundLabel>> {
    return this.sessionLabels.sessions(query);
  }

  /** @internal the propositions of the deleted sessions included */
  internalFindPropositionLabels(query: {
    propositionIds: readonly string[];
  }): Promise<Map<string, FoundLabel>> {
    return this.sessionLabels.propositions(query);
  }

  /** @internal */
  async internalGetSession(query: { sessionId: string }): Promise<FoundNominationSession> {
    const sessions = await this.sessionsFinder.find({ sessionIds: [query.sessionId] });
    const session = sessions.get(query.sessionId);
    if (!session) throw new NotFoundException();

    return session;
  }

  /** @internal a membre of one formation does not find the sessions of the other */
  internalGetVisibleSession(query: { role: RoleEnum; sessionId: string }): Promise<FoundNominationSession> {
    return this.sessionsFinder.getVisible(query);
  }

  /** @internal */
  internalFindSessionState(query: { sessionId: string }): Promise<NominationSessionState> {
    return this.sessionsFinder.state(query);
  }

  /** @internal */
  internalListMagistratPropositions(query: { magistratId: string; pagination: Pagination; role: RoleEnum }) {
    return this.internalListMagistratPropositionsQuery.handle(query);
  }

  /** @internal */
  internalFindLastAffectationVersion(query: { sessionId: string }): Promise<OptionalAffectationVersion> {
    return this.versions.last(query);
  }

  /** @internal */
  internalFindAffectationsPublicationStatus(query: {
    draftVersionId: string | null;
    publishedVersionId: string | null;
  }): Promise<PublicationStatus> {
    return this.versions.publicationStatus(query);
  }

  /** @internal */
  internalFindLastPublishedAffectationVersion(query: {
    sessionId: string;
  }): Promise<OptionalAffectationVersion> {
    return this.versions.lastPublished(query);
  }

  /** @internal */
  internalFindPublishedRapporteurs(query: {
    propositionIds: readonly string[];
  }): Promise<Map<string, { firstName: string; id: string; lastName: string }[]>> {
    return this.versions.findPublishedRapporteurs(query);
  }

  /** @internal */
  internalFindPropositionsByIds(query: {
    propositionIds: readonly string[];
  }): Promise<Map<string, FoundProposition>> {
    return this.hydratedPropositions.byIds(query);
  }

  /** @internal oldest session first, then by proposition number */
  internalFindMagistratsPropositions(query: {
    magistratIds: readonly string[];
  }): Promise<Map<string, MagistratProposition[]>> {
    return this.hydratedPropositions.byProposedMagistrats(query);
  }

  /** @internal */
  internalFindPropositionsRestituees(query: { propositionIds: ReadonlySet<string> }): Promise<Set<string>> {
    return this.propositionsRestituees.find(query);
  }

  /** @internal most recent session first, then by proposition number */
  internalSortPropositions(query: { propositionIds: readonly string[] }): Promise<string[]> {
    return this.hydratedPropositions.sort(query);
  }

  /** @internal */
  internalHydratePropositions(query: {
    propositionIds: readonly string[];
    role: RoleEnum;
  }): Promise<HydratedProposition[]> {
    return this.hydratedPropositions.hydrate(query);
  }

  @Transactional()
  async archiveSession(command: { sessionId: string; userId: string }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId);
    const remainingPropositionsCount = await this.sessionsRestitueesFinder.remainingPropositionsCount({
      sessionId: command.sessionId,
    });

    session.archive({ remainingPropositionsCount, userId: command.userId });
    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async deleteSession(command: { id: string; userId: string }): Promise<void> {
    const sessionId = command.id;
    const session = await this.nominationSessionRepository.find(sessionId);

    const attachmentsCount = await this.sessionsFinder.attachmentsCount({ sessionId });

    const version = await this.versions.last({ sessionId });
    const affectedRapporteursCount = await this.sessionsFinder.affectedRapporteursCount({
      sessionId,
      versionId: version.optionalId,
    });

    session.delete({
      affectedRapporteursCount,
      attachmentsCount,
      userId: command.userId,
    });

    await this.nominationSessionRepository.persist(session);
  }

  /** an affectation and a déport sent together wait for each other, so each one sees the other's membres */
  private async lockRapporteursAndDeports(sessionId: string): Promise<void> {
    await this.db.tx.$queryRawTyped(lockSessionRawQuery(sessionId));
  }
}
