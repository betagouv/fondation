import { Transactional } from '@nestjs-cls/transactional';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  type StreamableFile,
} from '@nestjs/common';

import { Prisma } from '../../generated/prisma/client';
import type { AuditionSchedule } from '../../utils/audition-schedule';
import type { DateOnly } from '../../utils/date-only';
import { isDefined } from '../../utils/is-defined';
import type { TimeOnly } from '../../utils/time-only';
import { Db } from '../framework/database';
import { Files } from '../framework/files';
import type { StoredFile } from '../framework/files/multipart/multipart.types';
import type { Pagination } from '../framework/pagination';
import { TransparenceService } from '../session/transparence/infrastructure/transparence.service';
import type { FormationEnum } from '../shared/formation.enum';
import type { Impersonation } from '../shared/policies/personal-content.policies';
import type { RoleEnum } from '../shared/role.enum';

import {
  Observation,
  UserNotAllowedToAttachScreenshotsError,
  UserNotAllowedToWriteCommentError,
} from './domain/observation';
import type { ObservationBlockTrackingStatus } from './domain/observation-block';
import type { ObservationFollowUpEnum } from './domain/observation-follow-up';
import type {
  ListedFollowedUpObservationSessionYearsDto,
  ListedFollowedUpObservationsDto,
} from './infrastructure/dtos/followed-up-observation.dto';
import { AttachedMembreCommentScreenshotsDto } from './infrastructure/dtos/observation-membre-comment.dto';
import type {
  CountedSessionObservationsDto,
  ListedObservedPropositionsDto,
  ListedSessionObservationsDto,
} from './infrastructure/dtos/session-observation.dto';
import type { FollowedUpObservationsFilters } from './infrastructure/finders/followed-up-observations.finder';
import {
  ObservantAuditionsFinder,
  type ObservantAuditionWithObservations,
} from './infrastructure/finders/observant-auditions.finder';
import { ObservationFinder } from './infrastructure/finders/observation.finder';
import {
  type PropositionObservation,
  PropositionObservationsFinder,
} from './infrastructure/finders/proposition-observations.finder';
import { CountSessionObservationsQuery } from './infrastructure/queries/count-session-observations.query';
import {
  FindPriorFollowUpsQuery,
  type FoundPriorFollowUpsDto,
} from './infrastructure/queries/find-prior-follow-ups.query';
import {
  GetObservationAttachmentUrlQuery,
  GetObservationAttachmentUrlResponseDto,
} from './infrastructure/queries/get-observation-attachment-url.query';
import {
  GetObservationDetailsQuery,
  GetObservationDetailsResponseDto,
} from './infrastructure/queries/get-observation-details.query';
import { ListFollowedUpObservationSessionYearsQuery } from './infrastructure/queries/list-followed-up-observation-session-years.query';
import { ListFollowedUpObservationsAsExcelQuery } from './infrastructure/queries/list-followed-up-observations-as-excel.query';
import { ListFollowedUpObservationsQuery } from './infrastructure/queries/list-followed-up-observations.query';
import {
  ListedObservationsAttachmentsDto,
  ListObservationsAttachmentsQuery,
} from './infrastructure/queries/list-observations-attachments.query';
import {
  ListObservationsQuery,
  ListObservationsResponseDto,
} from './infrastructure/queries/list-observations.query';
import { ListSessionObservationsQuery } from './infrastructure/queries/list-session-observations.query';
import { ObservantAuditionRepository } from './infrastructure/repositories/observant-audition.repository';
import { ObservationBlockRepository } from './infrastructure/repositories/observation-block.repository';
import { ObservationRepository } from './infrastructure/repositories/observation.repository';

@Injectable()
export class ObservationService {
  private readonly logger = new Logger(ObservationService.name);

  constructor(
    private readonly db: Db,
    private readonly observationRepository: ObservationRepository,
    private readonly getObservationDetailsQuery: GetObservationDetailsQuery,
    private readonly getObservationAttachmentUrlQuery: GetObservationAttachmentUrlQuery,
    private readonly listObservationsQuery: ListObservationsQuery,
    private readonly files: Files,
    private readonly listObservationsAttachmentsQuery: ListObservationsAttachmentsQuery,
    private readonly observationFinder: ObservationFinder,
    private readonly propositionObservationsFinder: PropositionObservationsFinder,
    private readonly observantAuditionRepository: ObservantAuditionRepository,
    private readonly observantAuditions: ObservantAuditionsFinder,
    private readonly listSessionObservationsQuery: ListSessionObservationsQuery,
    private readonly countSessionObservationsQuery: CountSessionObservationsQuery,
    private readonly listFollowedUpObservationsQuery: ListFollowedUpObservationsQuery,
    private readonly listFollowedUpObservationsAsExcelQuery: ListFollowedUpObservationsAsExcelQuery,
    private readonly listFollowedUpObservationSessionYearsQuery: ListFollowedUpObservationSessionYearsQuery,
    private readonly observationBlockRepository: ObservationBlockRepository,
    private readonly findPriorFollowUpsQuery: FindPriorFollowUpsQuery,

    @Inject(forwardRef(() => TransparenceService))
    private readonly transparences: TransparenceService,
  ) {}

  @Transactional()
  async createObservation(command: {
    dateReception: Date;
    description: string | undefined | null;
    files: readonly { id: string }[];
    magistratId: string;
    propositionId: string;
    sessionId: string;
    userId: string;
    linkedAttachments: readonly {
      fileId: string;
      observationId: string;
    }[];
  }): Promise<{ id: string }> {
    const [proposition] =
      (await this.observationFinder.findObservablePropositions({
        magistratId: command.magistratId,
        propositionIds: new Set([command.propositionId]),
        sessionId: command.sessionId,
      })) ?? [];
    const { items: existingAttachments } = await this.observationFinder.findExistingAttachments({
      attachments: command.linkedAttachments.map((attachment) => ({
        ...attachment,
        magistratId: command.magistratId,
      })),
    });

    if (!proposition) {
      throw new NotFoundException();
    }

    if (existingAttachments.length !== command.linkedAttachments.length) {
      this.logger.warn(
        `Did not find some linked attachments:\nCommand: \n  ${command.linkedAttachments.map((x) => '  - ' + JSON.stringify(x)).join('\n')}\n\nFound:\n   ${existingAttachments.map((x) => '  -' + JSON.stringify(x)).join('\n')}`,
      );
      throw new BadRequestException();
    }

    const observation = Observation.create({
      createdByUserId: command.userId,
      dateReception: command.dateReception,
      description: command.description,
      files: command.files,
      linkedAttachments: existingAttachments,
      magistratId: command.magistratId,
      proposition,
      sessionId: command.sessionId,
    });

    await this.observationRepository.persist(observation);

    return { id: observation.id };
  }

  @Transactional()
  async createObservations(command: {
    dateReception: Date;
    description: string | undefined | null;
    files: readonly { id: string }[];
    linkedAttachments: readonly { fileId: string; observationId: string }[];
    magistratId: string;
    propositionIds: readonly string[];
    sessionId: string;
    userId: string;
  }): Promise<void> {
    const propositions = await this.observationFinder.findObservablePropositions({
      magistratId: command.magistratId,
      propositionIds: new Set(command.propositionIds),
      sessionId: command.sessionId,
    });
    if (!propositions) throw new NotFoundException();

    // an attachment sent twice is linked once, and counted once against the attachments found
    const linkedAttachments = [
      ...new Map(
        command.linkedAttachments.map((attachment) => [
          `${attachment.observationId}/${attachment.fileId}`,
          attachment,
        ]),
      ).values(),
    ];
    const { items: existingAttachments } = await this.observationFinder.findExistingAttachments({
      attachments: linkedAttachments.map((attachment) => ({
        ...attachment,
        magistratId: command.magistratId,
      })),
    });
    if (existingAttachments.length !== linkedAttachments.length) throw new BadRequestException();

    const observations = Observation.createOnEach({
      createdByUserId: command.userId,
      dateReception: command.dateReception,
      description: command.description,
      files: command.files,
      linkedAttachments: existingAttachments,
      magistratId: command.magistratId,
      propositions,
      sessionId: command.sessionId,
    });
    await this.observationRepository.persistAll(observations);
  }

  @Transactional()
  async deleteObservation(command: {
    impersonatorId: string | null;
    observationId: string;
    propositionId: string;
    sessionId: string;
    userId: string;
  }): Promise<void> {
    const observation = await this.observationRepository.findById(command);

    observation.delete({
      ...command,
      isLastOfObservant: await this.observationRepository.isLastOfObservant(observation),
    });
    await this.observationRepository.persist(observation);
  }

  @Transactional()
  async updateObservation(command: {
    dateReception: Date;
    description: string | null | undefined;
    fileIdsToDetach: readonly string[];
    filesToAttach: readonly { id: string }[];
    impersonatorId: string | null;
    linkedAttachments: readonly { fileId: string; observationId: string }[];
    magistratId: string;
    observationId: string;
    propositionId: string;
    sessionId: string;
    userId: string;
  }): Promise<void> {
    const observation = await this.observationRepository.findById(command);

    if (command.magistratId !== observation.magistratId) {
      const existingObservation = await this.db.tx.observation.findUnique({
        select: { id: true } satisfies Prisma.ObservationSelect,
        where: {
          propositionId_magistratId: {
            magistratId: command.magistratId,
            propositionId: observation.propositionId,
          },
        },
      });

      if (existingObservation) {
        throw new ConflictException(
          'Une observation de ce magistrat existe déjà pour ce dossier de nomination',
        );
      }
    }

    observation.update({
      dateReception: command.dateReception,
      description: command.description,
      impersonatorId: command.impersonatorId,
      isLastOfObservant: await this.observationRepository.isLastOfObservant(observation),
      magistratId: command.magistratId,
      userId: command.userId,
    });
    observation.addAttachments({ files: command.filesToAttach });
    observation.removeAttachments({
      fileIds: command.fileIdsToDetach,
      isPropositionLocked: await this.transparences.internalIsPropositionLocked(command),
    });
    observation.linkAttachments({ attachments: command.linkedAttachments });

    await this.observationRepository.persist(observation);
  }

  @Transactional()
  async renameObservationAttachment(command: {
    fileId: string;
    name: string;
    observationId: string;
    propositionId: string;
    sessionId: string;
  }): Promise<void> {
    const observation = await this.observationRepository.findById(command);
    observation.renameAttachment({
      ...command,
      isPropositionLocked: await this.transparences.internalIsPropositionLocked(command),
    });
    await this.observationRepository.persist(observation);
  }

  /** @internal */
  internalFindPropositionsObservations(query: {
    propositionIds: ReadonlySet<string>;
    userId: string;
  }): Promise<Map<string, PropositionObservation[]>> {
    return this.propositionObservationsFinder.find(query);
  }

  /** @internal */
  internalFindMagistratObservations(query: {
    magistratId: string;
  }): Promise<{ dateReception: Date; id: string; propositionId: string }[]> {
    return this.propositionObservationsFinder.received(query);
  }

  /** @internal */
  internalFindPropositionsObservants(query: {
    propositionIds: ReadonlySet<string>;
  }): Promise<Map<string, { id: string; name: string }[]>> {
    return this.propositionObservationsFinder.observants(query);
  }

  /** @internal */
  internalFindObservantNames(query: { observationIds: readonly string[] }): Promise<Map<string, string>> {
    return this.propositionObservationsFinder.observantNames(query);
  }

  /** @internal */
  internalListObservantAuditions(query: { sessionId: string }): Promise<ObservantAuditionWithObservations[]> {
    return this.observantAuditions.findWithObservations(query);
  }

  /** @internal */
  internalFindObservantObservations(query: {
    magistratIds: readonly string[];
    sessionId: string;
  }): Promise<Map<string, { observationId: string; propositionId: string }[]>> {
    return this.observantAuditions.findObservations(query);
  }

  /** @internal */
  internalFindObservantAuditions(predicate: {
    magistratIds?: readonly string[];
    sessionId: string;
  }): Promise<Map<string, AuditionSchedule>> {
    return this.observantAuditions.findByMagistratId(predicate);
  }

  @Transactional()
  async scheduleObservantAudition(command: {
    auditionDateTime: { date: DateOnly; time: TimeOnly } | null;
    impersonatorId: string | null;
    observationId: string;
    propositionId: string;
    sessionId: string;
    userId: string;
  }): Promise<void> {
    const audition = await this.observantAuditionRepository.findByObservation(command);
    if (command.auditionDateTime)
      audition.schedule({ ...command, auditionDateTime: command.auditionDateTime });
    else audition.unschedule(command);
    await this.observantAuditionRepository.persist(audition);
  }

  @Transactional()
  listObservations(query: {
    propositionId: string;
    role: RoleEnum;
    sessionId: string;
  }): Promise<ListObservationsResponseDto> {
    return this.listObservationsQuery.handle(query);
  }

  @Transactional()
  getObservationAttachmentUrl(query: {
    fileId: string;
    observationId: string;
    propositionId: string;
    role: RoleEnum;
    sessionId: string;
  }): Promise<GetObservationAttachmentUrlResponseDto> {
    return this.getObservationAttachmentUrlQuery.handle(query);
  }

  getObservationDetails(query: {
    impersonation: Impersonation | undefined;
    observationId: string;
    propositionId: string;
    role: RoleEnum;
    sessionId: string;
    userId: string;
  }): Promise<GetObservationDetailsResponseDto> {
    return this.getObservationDetailsQuery.handle(query);
  }

  async attachMembreCommentScreenshots(command: {
    files: readonly StoredFile[];
    impersonation: Impersonation | undefined;
    observationId: string;
    propositionId: string;
    sessionId: string;
    userId: string;
  }): Promise<AttachedMembreCommentScreenshotsDto> {
    await this.db.withTransaction(async () => {
      const rapporteurs = await this.transparences.internalFindPublishedRapporteurs({
        propositionIds: [command.propositionId],
      });
      const rapporteurIds = (rapporteurs.get(command.propositionId) ?? []).map(({ id }) => id);

      const observation = await this.observationRepository.findById(command);

      try {
        observation.attachMembreCommentScreenshots({
          files: command.files.map((f) => ({ id: f.id })),
          impersonation: command.impersonation,
          rapporteurIds,
          userId: command.userId,
        });
      } catch (error) {
        if (error instanceof UserNotAllowedToAttachScreenshotsError) {
          throw new ForbiddenException();
        }
        throw error;
      }

      await this.observationRepository.persist(observation);
    });

    const urls = await this.files.getPublicUrls(command.files.map((file) => file.id));

    return {
      items: command.files
        .map((file) => {
          const url = urls[file.id]?.toString();
          if (!url) return undefined;

          return {
            id: file.id,
            name: file.name,
            url,
          };
        })
        .filter(isDefined),
    };
  }

  @Transactional()
  async writeMembreComment(command: {
    comment: string;
    impersonation: Impersonation | undefined;
    observationId: string;
    propositionId: string;
    sessionId: string;
    userId: string;
  }): Promise<void> {
    const rapporteurs = await this.transparences.internalFindPublishedRapporteurs({
      propositionIds: [command.propositionId],
    });
    const rapporteurIds = (rapporteurs.get(command.propositionId) ?? []).map(({ id }) => id);

    const observation = await this.observationRepository.findById(command);

    try {
      observation.writeMembreComment({
        comment: command.comment,
        impersonation: command.impersonation,
        rapporteurIds,
        userId: command.userId,
      });
    } catch (error) {
      if (error instanceof UserNotAllowedToWriteCommentError) {
        throw new ForbiddenException();
      }
      throw error;
    }

    await this.observationRepository.persist(observation);
  }

  @Transactional()
  async followUpWith(command: {
    comment: string | null;
    followUp: string | null;
    observationId: string;
    propositionId: string;
    sessionId: string;
    userId: string | null;
  }): Promise<void> {
    const observation = await this.observationRepository.findById(command);
    observation.followUpWith(command);
    await this.observationRepository.persist(observation);
  }

  @Transactional()
  async followUpOnObservations(command: {
    comment: string | null;
    followUp: string | null;
    observationIds: readonly string[];
    sessionId: string;
    userId: string;
  }): Promise<void> {
    const observations = await this.observationRepository.findAllInSession(command);
    // one refused suite rolls the transaction back: the observations change all together or not at all
    for (const observation of observations) {
      observation.followUpWith(command);
      await this.observationRepository.persist(observation);
    }
  }

  @Transactional()
  async trackObservationBlock(command: {
    comment: string | null;
    magistratId: string;
    sessionId: string;
    status: ObservationBlockTrackingStatus;
  }): Promise<void> {
    const block = await this.observationBlockRepository.find(command);
    block.track(command);
    await this.observationBlockRepository.persist(block);
  }

  listObservationsAttachments(query: {
    excludeObservationId: string | undefined;
    magistratId: string | undefined;
    sessionId: string;
  }): Promise<ListedObservationsAttachmentsDto> {
    return this.listObservationsAttachmentsQuery.handle(query);
  }

  listSessionObservations(query: {
    filters: { followUps: readonly (ObservationFollowUpEnum | null)[]; search: string | null };
    pagination: Pagination;
    role: RoleEnum;
    sessionId: string;
    sortBy: 'dateReception' | 'observedMagistrat' | null;
    sortDesc: boolean;
  }): Promise<ListedSessionObservationsDto> {
    return this.listSessionObservationsQuery.handle(query);
  }

  listFollowedUpObservations(query: {
    filters: FollowedUpObservationsFilters & { formation: FormationEnum };
    pagination: Pagination;
    sortBy: 'dateReception' | null;
    sortDesc: boolean;
  }): Promise<ListedFollowedUpObservationsDto> {
    return this.listFollowedUpObservationsQuery.handle(query);
  }

  listFollowedUpObservationsAsExcel(query: {
    filters: FollowedUpObservationsFilters;
    sortBy: 'dateReception' | null;
    sortDesc: boolean;
  }): Promise<StreamableFile> {
    return this.listFollowedUpObservationsAsExcelQuery.handle(query);
  }

  listFollowedUpObservationSessionYears(query: {
    formation: FormationEnum;
  }): Promise<ListedFollowedUpObservationSessionYearsDto> {
    return this.listFollowedUpObservationSessionYearsQuery.handle(query);
  }

  findPriorFollowUps(query: {
    propositionId: string;
    role: RoleEnum;
    sessionId: string;
  }): Promise<FoundPriorFollowUpsDto> {
    return this.findPriorFollowUpsQuery.handle(query);
  }

  countSessionObservations(query: {
    role: RoleEnum;
    sessionId: string;
  }): Promise<CountedSessionObservationsDto> {
    return this.countSessionObservationsQuery.handle(query);
  }

  /**
   * the propositions of the session Observation.canObserve closes to the observant; only those holding an
   * observation are read, so a rule that closes a proposition without any has to widen the finder
   */
  @Transactional()
  async listObservedPropositions(query: {
    magistratId: string;
    sessionId: string;
  }): Promise<ListedObservedPropositionsDto> {
    const propositionIds = (await this.observationFinder.findSessionObservedPropositions(query))
      .filter((proposition) => !Observation.canObserve({ magistratId: query.magistratId, proposition }))
      .map(({ id }) => id);
    if (!propositionIds.length) return { items: [] };

    const propositions = await this.transparences.internalFindPropositionsByIds({ propositionIds });
    const sorted = await this.transparences.internalSortPropositions({ propositionIds });
    return { items: sorted.map((id) => ({ id, number: propositions.get(id)?.number ?? null })) };
  }
}
