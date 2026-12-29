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
import { NominationFileAttachmentTypeEnum } from '../../../shared/nomination-file-attachment-type.enum';
import {
  NominationFileOutcome,
  NominationFileOutcomeEnum,
} from '../../../shared/nomination-file-outcome.enum';
import * as policies from '../../../shared/policies/nomination-file.policies';
import type { Impersonation } from '../../../shared/policies/personal-content.policies';
import { canReadSession } from '../../../shared/policies/session.policies';
import { PriorityEnum } from '../../../shared/priority.enum';
import type { PublicationStatus } from '../../../shared/publication-status.enum';
import { roleToFormation, type RoleEnum } from '../../../shared/role.enum';
import { TypeDeSaisineEnum } from '../../../shared/type-de-saisine.enum';
import { SessionTransparence } from '../domain/session-transparence';
import { LodamTransparenceFile } from '../domain/transparence-file';

import { ListNominationFilesQueryDto, type UpdatedMembresDeportesDto } from './dtos/nomination-file.dto';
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
  type HydratedNominationFile,
  type FoundNominationFile,
  HydratedNominationFilesFinder,
  type MagistratProposition,
} from './finders/hydrated-nomination-files.finder';
import { LolfiNominationSessionFinder } from './finders/lolfi-nomination-session.finder';
import { MagistratExcludedMembresFinder } from './finders/magistrat-excluded-membres.finder';
import { MembresDeportesFinder } from './finders/membres-deportes.finder';
import { NominationFileOutcomesFinder } from './finders/nomination-file-outcomes.finder';
import {
  type NominationFileProgress,
  NominationFilesProgressFinder,
} from './finders/nomination-files-progress.finder';
import { RapporteursAffectationFinder } from './finders/rapporteurs-affectation.finder';
import { ReportedSessionsFinder } from './finders/reported-sessions.finder';
import { type FoundLabel, SessionLabelsFinder } from './finders/session-labels.finder';
import { SessionReportedFilesFinder } from './finders/session-reported-files.finder';
import { type SessionStatus, SessionStatusesFinder } from './finders/session-statuses.finder';
import { SynchronisedLolfiSessionsFinder } from './finders/synchronised-lolfi-sessions.finder';
import { TransparenceFilesFinder } from './finders/transparence-files.finder';
import {
  type FoundNominationSession,
  NominationSessionFinder,
  type NominationSessionState,
} from './finders/transparence-session.finder';
import {
  CountNominationFilesByStatusQuery,
  NominationFilesStatusCountDto,
} from './queries/count-nomination-files-by-status.query';
import { CountSessionAuditionsQuery } from './queries/count-session-auditions.query';
import { CountedUnaffectedFilesDto, CountUnaffectedFilesQuery } from './queries/count-unaffected-files.query';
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
  type DetailedNominationFileAttachmentDto,
  DetailNominationFileAttachmentQuery,
} from './queries/detail-nomination-file-attachment.query';
import {
  DetailedNominationFileAuditionHistoryDto,
  DetailNominationFileAuditionHistoryQuery,
} from './queries/detail-nomination-file-audition-history.query';
import {
  type DetailedNominationSessionAttachmentDto,
  DetailNominationSessionAttachmentQuery,
} from './queries/detail-nomination-session-attachment.query';
import {
  type DetailedNominationSessionDto,
  DetailNominationSessionQuery,
} from './queries/detail-nomination-session.query';
import {
  type DetailedSessionCommentDto,
  DetailSessionCommentQuery,
} from './queries/detail-session-comment.query';
import { GetLolfiMagistratUrlQuery, LolfiMagistratUrlDto } from './queries/get-lolfi-magistrat-url.query';
import {
  InternalFindDocsNominationFilesQuery,
  InternalFoundOrdreDuJourNominationFiles,
} from './queries/internal-find-docs-nomination-files.query';
import { InternalListMagistratNominationFilesQuery } from './queries/internal-list-magistrat-nomination-files.query';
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
  type ListedNominationFileAttachmentDto,
  ListNominationFileAttachmentsQuery,
} from './queries/list-nomination-file-attachments.query';
import { ListNominationFilesAsExcelQuery } from './queries/list-nomination-files-as-excel.query';
import {
  type DetailedNominationFileDto,
  ListNominationFilesQuery,
  type PaginatedNominationFiles,
} from './queries/list-nomination-files.query';
import {
  type ListedNominationSessionAttachmentDto,
  ListNominationSessionAttachmentsQuery,
} from './queries/list-nomination-session-attachments.query';
import {
  ListedNominationSessionsDto,
  ListNominationSessionsQuery,
} from './queries/list-nomination-sessions.query';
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
    private readonly detailNominationFileAuditionHistoryQuery: DetailNominationFileAuditionHistoryQuery,
    private readonly detailNominationFileAttachmentQuery: DetailNominationFileAttachmentQuery,
    private readonly detailAffectationHistoryQuery: DetailAffectationHistoryQuery,
    private readonly detailNominationSessionAttachmentQuery: DetailNominationSessionAttachmentQuery,
    private readonly detailNominationSessionQuery: DetailNominationSessionQuery,
    private readonly detailSessionCommentQuery: DetailSessionCommentQuery,
    private readonly getLolfiMagistratUrlQuery: GetLolfiMagistratUrlQuery,
    private readonly hydratedNominationFiles: HydratedNominationFilesFinder,
    private readonly internalListMagistratNominationFilesQuery: InternalListMagistratNominationFilesQuery,
    private readonly listMembreSessionsQuery: ListMembreSessionsQuery,
    private readonly internalFindNominationFilesQuery: InternalFindDocsNominationFilesQuery,
    private readonly listNominationFileAttachmentsQuery: ListNominationFileAttachmentsQuery,
    private readonly listNominationFilesQuery: ListNominationFilesQuery,
    private readonly listNominationSessionAttachmentsQuery: ListNominationSessionAttachmentsQuery,
    private readonly listNominationSessionsQuery: ListNominationSessionsQuery,
    private readonly listArchivedNominationSessionsQuery: ListArchivedNominationSessionsQuery,
    private readonly nominationSessionFileFinder: TransparenceFilesFinder,
    private readonly nominationSessionRepository: SessionTransparenceRepository,
    private readonly membresDeportesFinder: MembresDeportesFinder,
    private readonly magistratExcludedMembresFinder: MagistratExcludedMembresFinder,
    private readonly listCurrentlyAffectedRapporteursQuery: ListCurrentlyAffectedRapporteursQuery,
    private readonly countUnaffectedFilesQuery: CountUnaffectedFilesQuery,
    private readonly countNominationFilesByStatusQuery: CountNominationFilesByStatusQuery,
    private readonly countUsersNewSessionsQuery: CountUsersNewSessionsQuery,
    private readonly countSessionAuditionsQuery: CountSessionAuditionsQuery,
    private readonly listMissingEvaluationsAsExcelQuery: ListMissingEvaluationsAsExcelQuery,
    private readonly listSessionAuditionsAsExcelQuery: ListSessionAuditionsAsExcelQuery,
    private readonly listSessionAuditionsQuery: ListSessionAuditionsQuery,
    private readonly listNominationFilesAsExcelQuery: ListNominationFilesAsExcelQuery,
    private readonly lolfiNominationSessionFinder: LolfiNominationSessionFinder,
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly versions: AffectationVersionFinder,
    private readonly sessionsFinder: NominationSessionFinder,
    private readonly nominationFileOutcomesFinder: NominationFileOutcomesFinder,
    private readonly nominationFilesProgressFinder: NominationFilesProgressFinder,
    private readonly synchronisedLolfiSessionsFinder: SynchronisedLolfiSessionsFinder,
    private readonly reportedFiles: SessionReportedFilesFinder,
    private readonly reportedSessionsFinder: ReportedSessionsFinder,
    private readonly rapporteursAffectation: RapporteursAffectationFinder,
    private readonly sessionLabels: SessionLabelsFinder,
    private readonly sessionStatuses: SessionStatusesFinder,

    @Inject(forwardRef(() => DocsService))
    private readonly docs: DocsService,
  ) {}

  /** @internal */
  internalFindSeenNominationFileAudition(query: {
    nominationFileId: string;
    role: RoleEnum;
  }): Promise<SeenAudition> {
    return this.auditionsSeen.findNominationFile(query);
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
    nominationFileIds: readonly string[];
    sessionId: string;
  }): Promise<{ allowsAudition: boolean; isLocked: boolean }[]> {
    // an empty set would load every nomination file of the session
    if (!query.nominationFileIds.length) return Promise.resolve([]);

    return this.nominationSessionFileFinder
      .findSnapshots({ nominationFileIds: new Set(query.nominationFileIds), sessionId: query.sessionId })
      .then((files) =>
        files.map((file) => ({
          allowsAudition: policies.canScheduleAudition(file, { isArchived: false }),
          isLocked: !!policies.nominationFileLock(file, { isArchived: false }),
        })),
      );
  }

  /** @internal a figé dossier keeps the attachments of its observations and of its synthèse as they are */
  async internalIsNominationFileLocked(query: { nominationFileId: string }): Promise<boolean> {
    const reported = await this.reportedFiles.find({ nominationFileIds: new Set([query.nominationFileId]) });

    return !!policies.nominationFileLock(
      { isReported: reported.has(query.nominationFileId) },
      { isArchived: false },
    );
  }

  /** @internal */
  internalFindRapporteursAffectation(query: {
    nominationFileId: string;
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
    affectations: readonly { nominationFileId: string; rapporteurIds: readonly string[] }[];
    authorId: string;
    sessionId: string;
  }): Promise<void> {
    await this.lockRapporteursAndDeports(command.sessionId);
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      nominationFileIds: new Set(command.affectations.map(({ nominationFileId }) => nominationFileId)),
    });

    const membreIds = Array.from(
      new Set(command.affectations.flatMap((affectation) => affectation.rapporteurIds)),
    );

    const formationMembreIds = await this.membres
      .findMembres({ formation: session.formation, ids: membreIds })
      .then((ids) => new Set(ids));

    const nominationFileIds = new Set(command.affectations.map(({ nominationFileId }) => nominationFileId));
    const assignedRapporteurIds = await this.rapporteursAffectation.findAssigned({
      nominationFileIds: [...nominationFileIds],
      sessionId: command.sessionId,
    });
    const membreDeporteIdsByFile = await this.membresDeportesFinder.findIds({ nominationFileIds });

    session.affectNominationFileRapporteurs({
      ...command,
      assignedRapporteurIds,
      formationMembreIds,
      magistratExcludedMembreIdsByFile: await this.magistratExcludedMembresFinder.findIds({
        nominationFileIds,
      }),
      membreDeporteIdsByFile,
    });

    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async updateNominationFilesPriorities(command: {
    items: readonly { nominationFileId: string; priorities: PriorityEnum[] }[];
    sessionId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      nominationFileIds: new Set(command.items.map(({ nominationFileId }) => nominationFileId)),
    });

    for (const item of command.items) session.setNominationFilePriority(item);

    await this.nominationSessionRepository.persist(session);
  }

  async listNominationFiles(query: {
    filters: {
      missingEvaluation: boolean | undefined;
      nominationFileIds: readonly string[] | undefined;
      outcomes: readonly (NominationFileOutcomeEnum | null)[];
      priorities: readonly (PriorityEnum | null)[];
      rapporteurIds: readonly (string | null)[];
      search: string | null;
    };
    pagination: Pagination;
    sessionId: string;
    sorting: Sortable<ListNominationFilesQueryDto>;
    user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum };
  }): Promise<PaginatedNominationFiles> {
    return this.listNominationFilesQuery.handle(query);
  }

  async detailNominationFile(query: {
    nominationFileId: string;
    sessionId: string;
    user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum };
  }): Promise<DetailedNominationFileDto> {
    const file = await this.listNominationFilesQuery.detail(query);
    if (!file) throw new NotFoundException();

    return file;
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
    nominationFileIds: readonly string[] | undefined;
    sessionId: string;
  }): Promise<void> {
    await this.lockRapporteursAndDeports(command.sessionId);
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      nominationFileIds: new Set(command.nominationFileIds),
    });

    const autoAffectations = await this.autoAffectationsFinder.find({
      excludedMembreIds: command.excludedMembreIds,
      nominationFileIds: command.nominationFileIds,
      sessionId: command.sessionId,
    });

    const formationMembreIds = await this.membres
      .findMembres({ formation: session.formation, ids: undefined })
      .then((ids) => new Set(ids));

    session.autoAffectNominationFileRapporteurs({
      authorId: command.authorId,
      autoAffectations,
      formationMembreIds,
    });
    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async updateNominationFileComment(command: {
    comment: string | null;
    impersonatorId: string | null;
    nominationFileId: string;
    sessionId: string;
    userId: string;
  }): Promise<void> {
    await this.db.tx.dossierDeNomination.update({
      data: { comment: command.comment },
      where: {
        id: command.nominationFileId,
        sessionId: command.sessionId,
      },
    });

    await this.db.tx.nominationFileCommentVersion.create({
      data: {
        comment: command.comment,
        impersonatorId: command.impersonatorId,
        nominationFileId: command.nominationFileId,
        writtenAt: this.clock.now(),
        writtenBy: command.userId,
      },
    });
  }

  @Transactional()
  async updateNominationFileMissingEvaluation(command: {
    missingEvaluation: boolean;
    nominationFileId: string;
    sessionId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      nominationFileIds: new Set([command.nominationFileId]),
    });

    session.updateMissingEvaluation({
      missingEvaluation: command.missingEvaluation,
      nominationFileId: command.nominationFileId,
    });

    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async updateNominationFileMissingEvaluationComment(command: {
    comment: string | null;
    nominationFileId: string;
    sessionId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      nominationFileIds: new Set([command.nominationFileId]),
    });

    session.updateMissingEvaluationComment({
      comment: command.comment,
      nominationFileId: command.nominationFileId,
    });

    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async updateNominationFilesMembresDeportes(command: {
    authorId: string;
    deports: readonly { membreIds: readonly string[]; nominationFileId: string }[];
    sessionId: string;
  }): Promise<void> {
    await this.lockRapporteursAndDeports(command.sessionId);
    const nominationFileIds = new Set(command.deports.map(({ nominationFileId }) => nominationFileId));
    const session = await this.nominationSessionRepository.find(command.sessionId, { nominationFileIds });

    const membreDeporteIdsByFile = await this.membresDeportesFinder.findIds({ nominationFileIds });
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
      membreDeporteIdsByFile,
      rapporteursByFile: await this.versions.findPublishedAndLatestRapporteurs({
        nominationFileIds: [...nominationFileIds],
      }),
    });
    await this.docs.internalInvalidateDocs(await this.nominationSessionRepository.persist(session));
  }

  @Transactional()
  async updateMembresDeportes(command: {
    authorId: string;
    membreIds: readonly string[];
    nominationFileId: string;
    sessionId: string;
  }): Promise<UpdatedMembresDeportesDto> {
    const { authorId, membreIds, nominationFileId, sessionId } = command;
    await this.updateNominationFilesMembresDeportes({
      authorId,
      deports: [{ membreIds, nominationFileId }],
      sessionId,
    });

    const deports = await this.membresDeportesFinder.find({ nominationFileIds: new Set([nominationFileId]) });
    return { membresDeportes: deports.get(nominationFileId) ?? [] };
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

  detailNominationFileAuditionHistory(query: {
    nominationFileId: string;
    sessionId: string;
  }): Promise<DetailedNominationFileAuditionHistoryDto> {
    return this.detailNominationFileAuditionHistoryQuery.handle(query);
  }

  detailAuditionsPublication(query: { sessionId: string }): Promise<DetailedAuditionsPublicationDto> {
    return this.detailAuditionsPublicationQuery.handle(query);
  }

  @Transactional()
  async updateNominationFileAuditionRequest(command: {
    impersonatorId: string | null;
    nominationFileId: string;
    requested: boolean;
    sessionId: string;
    userId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      nominationFileIds: new Set([command.nominationFileId]),
    });
    session.defineAuditionRequest(command);
    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async updateNominationFileAuditionDate(command: {
    auditionDateTime: { date: DateOnly; time: TimeOnly } | null;
    impersonatorId: string | null;
    nominationFileId: string;
    sessionId: string;
    userId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      nominationFileIds: new Set([command.nominationFileId]),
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
    files: readonly LodamTransparenceFile[];
    formation: FormationEnum;
    name: string;
    observationClosingDate: DateOnly;
    positionStartDate: DateOnly | null;
    userId: string;
  }): Promise<{ id: string }> {
    const fullNames = command.files.flatMap(({ rapporteurs }) => rapporteurs);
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
  async updateSessionNominationFileObservers(command: {
    files: readonly LodamTransparenceFile[];
    sessionId: string;
  }): Promise<void> {
    const existingNominationFiles = await this.nominationSessionFileFinder.bySessionAndFileNumber({
      fileNumbers: command.files.map(({ fileNumber }) => fileNumber),
      sessionId: command.sessionId,
    });

    const session = await this.nominationSessionRepository.find(command.sessionId, {
      nominationFileIds: new Set(existingNominationFiles.map(({ id }) => id)),
    });

    session.updateNominationFileObservers({
      existingNominationFiles,
      nominationFiles: command.files,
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
  async addNominationFileAttachments(command: {
    files: { id: string }[];
    nominationFileId: string;
    sessionId: string;
    type: NominationFileAttachmentTypeEnum;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId);

    session.addNominationFileAttachments({
      files: command.files,
      nominationFileId: command.nominationFileId,
      type: command.type,
    });
    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async removeNominationFileAttachment(command: {
    fileId: string;
    nominationFileId: string;
    sessionId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId);

    session.removeNominationFileAttachment({
      fileId: command.fileId,
      nominationFileId: command.nominationFileId,
    });
    await this.nominationSessionRepository.persist(session);
  }

  @Transactional()
  async renameNominationFileAttachment(command: {
    fileId: string;
    name: string;
    nominationFileId: string;
    sessionId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      nominationFileIds: new Set([command.nominationFileId]),
    });

    session.renameNominationFileAttachment(command);
    await this.nominationSessionRepository.persist(session);
  }

  listNominationFileAttachments(query: {
    nominationFileId: string;
    role: RoleEnum;
    sessionId: string;
  }): Promise<ListedNominationFileAttachmentDto> {
    return this.listNominationFileAttachmentsQuery.handle(query);
  }

  detailNominationFileAttachment(query: {
    fileId: string;
    nominationFileId: string;
    role: RoleEnum;
    sessionId: string;
  }): Promise<DetailedNominationFileAttachmentDto> {
    return this.detailNominationFileAttachmentQuery.handle(query);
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
      positionStartDate: DateOnly | null;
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

  defineNominationFileOutcome(command: {
    comment: string | null;
    nominationFileId: string;
    outcome: NominationFileOutcomeEnum | null;
    sessionId: string;
  }): Promise<void> {
    return this.defineNominationFilesOutcome({
      items: [{ comment: command.comment, nominationFileId: command.nominationFileId }],
      outcome: command.outcome,
      sessionId: command.sessionId,
    });
  }

  @Transactional()
  async defineNominationFilesOutcome(command: {
    items: readonly { comment: string | null; nominationFileId: string }[];
    outcome: NominationFileOutcomeEnum | null;
    sessionId: string;
  }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      nominationFileIds: new Set(command.items.map(({ nominationFileId }) => nominationFileId)),
    });

    for (const { comment, nominationFileId } of command.items) {
      session.defineNominationFileOutcome({
        nominationFileId,
        outcome: isDefined(command.outcome)
          ? NominationFileOutcome.from({ comment, outcome: command.outcome })
          : null,
      });
    }

    await this.docs.internalInvalidateDocs(await this.nominationSessionRepository.persist(session));
  }

  @Transactional()
  async writeNominationFileMembreMemo(command: {
    memo: string;
    nominationFileId: string;
    sessionId: string;
    user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum };
  }) {
    const { memo, nominationFileId, user } = command;
    const session = await this.nominationSessionRepository.find(command.sessionId, {
      formation: roleToFormation(user.role),
      nominationFileIds: new Set([nominationFileId]),
    });
    const rapporteurs = await this.versions.findPublishedRapporteurs({
      nominationFileIds: [nominationFileId],
    });
    const rapporteurIds = (rapporteurs.get(nominationFileId) ?? []).map(({ id }) => id);

    session.writeNominationFileMembreMemo({ memo, nominationFileId, rapporteurIds, user });

    return this.nominationSessionRepository.persist(session);
  }

  getLolfiMagistratUrl(query: {
    nominationFileId: string;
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

  countUnaffectedFiles(query: {
    nominationFileIds: readonly string[] | undefined;
    sessionId: string;
  }): Promise<CountedUnaffectedFilesDto> {
    return this.countUnaffectedFilesQuery.handle(query);
  }

  listNominationFilesAsExcel(query: { sessionId: string }): Promise<StreamableFile> {
    return this.listNominationFilesAsExcelQuery.handle(query);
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

  countNominationFilesByStatus(query: { sessionId: string }): Promise<NominationFilesStatusCountDto> {
    return this.countNominationFilesByStatusQuery.handle(query);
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
  async hideAlert(command: { nominationFileId: string; sessionId: string }): Promise<void> {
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
  async internalFindNominationFiles(query: {
    ids?: readonly string[] | undefined;
    sessionId: string;
  }): Promise<InternalFoundOrdreDuJourNominationFiles> {
    return Sentry.startSpan(
      { name: 'fr.csm.fondation:sessions:internalFindOrdreDuJourNominationFiles' },
      () => this.internalFindNominationFilesQuery.handle(query),
    );
  }

  /** @internal the given files the session holds, whether their magistrat is identified or not */
  internalFindSessionNominationFileIds(query: {
    ids: readonly string[];
    sessionId: string;
  }): Promise<Set<string>> {
    return this.nominationSessionFileFinder.idsInSession(query);
  }

  /** @internal */
  internalGetSessionFormation(query: { sessionId: string }): Promise<FormationEnum> {
    return this.sessionsFinder.formation(query);
  }

  /** @internal */
  internalFindNominationFilesProgress(query: {
    affectationVersionId: string;
    nominationFileIds: readonly string[];
  }): Promise<Map<string, NominationFileProgress>> {
    return this.nominationFilesProgressFinder.find(query);
  }

  /** @internal */
  internalFindSessionNominationFileOutcomes(query: {
    sessionId: string;
  }): Promise<Map<string, NominationFileOutcomeEnum | null>> {
    return this.nominationFileOutcomesFinder.bySession(query);
  }

  /** @internal */
  internalCountAffectedRapporteurs(query: {
    sessionId: string;
    versionId: string | undefined;
  }): Promise<number> {
    return this.sessionsFinder.affectedRapporteursCount(query);
  }

  /** @internal */
  internalFindNominationFileOutcomes(query: {
    nominationFileIds: ReadonlySet<string>;
  }): Promise<Map<string, NominationFileOutcomeEnum | null>> {
    return this.nominationFileOutcomesFinder.find(query);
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

  /** @internal the files of the deleted sessions included */
  internalFindNominationFileLabels(query: {
    nominationFileIds: readonly string[];
  }): Promise<Map<string, FoundLabel>> {
    return this.sessionLabels.nominationFiles(query);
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
  internalListMagistratNominationFiles(query: {
    magistratId: string;
    pagination: Pagination;
    role: RoleEnum;
  }) {
    return this.internalListMagistratNominationFilesQuery.handle(query);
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
    nominationFileIds: readonly string[];
  }): Promise<Map<string, { firstName: string; id: string; lastName: string }[]>> {
    return this.versions.findPublishedRapporteurs(query);
  }

  /** @internal */
  internalFindNominationFilesByIds(query: {
    nominationFileIds: readonly string[];
  }): Promise<Map<string, FoundNominationFile>> {
    return this.hydratedNominationFiles.byIds(query);
  }

  /** @internal oldest session first, then by file number */
  internalFindMagistratsPropositions(query: {
    magistratIds: readonly string[];
  }): Promise<Map<string, MagistratProposition[]>> {
    return this.hydratedNominationFiles.byProposedMagistrats(query);
  }

  /** @internal */
  internalFindReportedNominationFiles(query: {
    nominationFileIds: ReadonlySet<string>;
  }): Promise<Set<string>> {
    return this.reportedFiles.find(query);
  }

  /** @internal most recent session first, then by file number */
  internalSortNominationFiles(query: { nominationFileIds: readonly string[] }): Promise<string[]> {
    return this.hydratedNominationFiles.sort(query);
  }

  /** @internal */
  internalHydrateNominationFiles(query: {
    nominationFileIds: readonly string[];
    role: RoleEnum;
  }): Promise<HydratedNominationFile[]> {
    return this.hydratedNominationFiles.hydrate(query);
  }

  @Transactional()
  async archiveSession(command: { sessionId: string; userId: string }): Promise<void> {
    const session = await this.nominationSessionRepository.find(command.sessionId);
    const unreportedFileCount = await this.reportedSessionsFinder.unreportedFilesCount({
      sessionId: command.sessionId,
    });

    session.archive({ unreportedFileCount, userId: command.userId });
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
