import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException, type StreamableFile } from '@nestjs/common';

import type { DateOnly } from '../../utils/date-only';
import { CallsForApplicationsService } from '../calls-for-applications/calls-for-applications.service';
import type { CourtOfCassationPoolPost } from '../calls-for-applications/domain/pool';
import type {
  PoolPost,
  PoolQuery,
} from '../calls-for-applications/infrastructure/finders/pool-applications.finder';
import type { ListedPoolApplicationsDto } from '../calls-for-applications/infrastructure/queries/list-pool-applications.query';
import { Pagination } from '../framework/pagination';
import { Sortable } from '../framework/sorting';
import type { CourtOfCassationPosition } from '../shared/court-of-cassation-position.enum';

import type { AlertDeadline, PositionAlert } from './domain/position-alert';
import type { PositionStatus } from './domain/position-status';
import type { VacancyReason } from './domain/position-vacancy';
import type { VeilleReader } from './domain/veille-reader';
import type {
  ListCourtOfAppealFirstPresidentsDto,
  ListCourtOfCassationHoldersDto,
  ListJudicialCourtPresidentsDto,
} from './infrastructure/dtos/veille-des-postes.dto';
import {
  FindPositionCommentQuery,
  FoundPositionCommentDto,
} from './infrastructure/queries/find-position-comment.query';
import {
  FindPositionVacancyQuery,
  FoundPositionVacancyDto,
} from './infrastructure/queries/find-position-vacancy.query';
import {
  ListCourtOfAppealFirstPresidentsQuery,
  ListedCourtOfAppealFirstPresidentsDto,
} from './infrastructure/queries/list-court-of-appeal-first-presidents.query';
import {
  ListCourtOfCassationHoldersQuery,
  ListedCourtOfCassationHoldersDto,
} from './infrastructure/queries/list-court-of-cassation-holders.query';
import {
  ListedJudicialCourtPresidentsDto,
  ListJudicialCourtPresidentsQuery,
} from './infrastructure/queries/list-judicial-court-presidents.query';
import {
  OpenedPositionVacancyAttachmentDto,
  OpenPositionVacancyAttachmentQuery,
} from './infrastructure/queries/open-position-vacancy-attachment.query';
import { PositionCommentRepository } from './infrastructure/repositories/position-comment.repository';
import { PositionVacancyRepository } from './infrastructure/repositories/position-vacancy.repository';

type StatusAndAlertFilters = {
  alerts: readonly PositionAlert[];
  deadlines: readonly AlertDeadline[];
  pagination: Pagination;
  search: string | undefined;
  statuses: readonly PositionStatus[];
};

type CourtOfCassationPost = CourtOfCassationPoolPost & { profiledPostId: string | null };

@Injectable()
export class VeilleDesPostesService {
  constructor(
    private readonly callsForApplications: CallsForApplicationsService,
    private readonly comments: PositionCommentRepository,
    private readonly findPositionCommentQuery: FindPositionCommentQuery,
    private readonly findPositionVacancyQuery: FindPositionVacancyQuery,
    private readonly listCourtOfAppealFirstPresidentsQuery: ListCourtOfAppealFirstPresidentsQuery,
    private readonly listCourtOfCassationHoldersQuery: ListCourtOfCassationHoldersQuery,
    private readonly listJudicialCourtPresidentsQuery: ListJudicialCourtPresidentsQuery,
    private readonly openPositionVacancyAttachmentQuery: OpenPositionVacancyAttachmentQuery,
    private readonly vacancies: PositionVacancyRepository,
  ) {}

  @Transactional()
  async declarePositionVacancy(command: {
    authorId: string;
    files: readonly { id: string }[];
    magistratId: string;
    reason: VacancyReason;
    reasonDetail: string | null;
    startDate: DateOnly;
  }): Promise<void> {
    const vacancy = await this.vacancies.find(command);
    vacancy.declare({ ...command, fileIds: command.files.map(({ id }) => id) });
    await this.vacancies.persist(vacancy);
  }

  findCourtComment(query: { courtId: string; reader: VeilleReader }): Promise<FoundPositionCommentDto> {
    return this.findPositionCommentQuery.handle(query);
  }

  findPositionComment(query: {
    magistratId: string;
    reader: VeilleReader;
  }): Promise<FoundPositionCommentDto> {
    return this.findPositionCommentQuery.handle(query);
  }

  findPositionVacancy(query: {
    magistratId: string;
    reader: VeilleReader;
  }): Promise<FoundPositionVacancyDto> {
    return this.findPositionVacancyQuery.handle(query);
  }

  listCourtPoolApplications(
    query: PoolQuery & { courtId: string; pagination: Pagination },
  ): Promise<ListedPoolApplicationsDto> {
    return this.callsForApplications.internalListPoolApplications({
      ...query,
      post: { courtId: query.courtId },
    });
  }

  listCourtPoolApplicationsAsExcel(query: PoolQuery & { courtId: string }): Promise<StreamableFile> {
    return this.callsForApplications.internalListPoolApplicationsAsExcel({
      ...query,
      post: { courtId: query.courtId },
    });
  }

  listCourtOfCassationPoolApplications(
    query: PoolQuery & CourtOfCassationPost & { pagination: Pagination },
  ): Promise<ListedPoolApplicationsDto> {
    return this.callsForApplications.internalListPoolApplications({
      ...query,
      post: courtOfCassationPoolPostOf(query),
    });
  }

  listCourtOfCassationPoolApplicationsAsExcel(
    query: PoolQuery & CourtOfCassationPost,
  ): Promise<StreamableFile> {
    return this.callsForApplications.internalListPoolApplicationsAsExcel({
      ...query,
      post: courtOfCassationPoolPostOf(query),
    });
  }

  listCourtOfAppealFirstPresidents(
    query: StatusAndAlertFilters & {
      reader: VeilleReader;
      sorting: Sortable<ListCourtOfAppealFirstPresidentsDto>;
    },
  ): Promise<ListedCourtOfAppealFirstPresidentsDto> {
    return this.listCourtOfAppealFirstPresidentsQuery.handle(query);
  }

  listCourtOfCassationHolders(
    query: StatusAndAlertFilters & {
      positions: readonly CourtOfCassationPosition[];
      reader: VeilleReader;
      sorting: Sortable<ListCourtOfCassationHoldersDto>;
    },
  ): Promise<ListedCourtOfCassationHoldersDto> {
    return this.listCourtOfCassationHoldersQuery.handle(query);
  }

  listJudicialCourtPresidents(
    query: StatusAndAlertFilters & {
      reader: VeilleReader;
      ressorts: readonly string[];
      sorting: Sortable<ListJudicialCourtPresidentsDto>;
    },
  ): Promise<ListedJudicialCourtPresidentsDto> {
    return this.listJudicialCourtPresidentsQuery.handle(query);
  }

  openPositionVacancyAttachment(query: {
    fileId: string;
    magistratId: string;
  }): Promise<OpenedPositionVacancyAttachmentDto> {
    return this.openPositionVacancyAttachmentQuery.handle(query);
  }

  @Transactional()
  async removePositionVacancyAttachment(command: { fileId: string; magistratId: string }): Promise<void> {
    const vacancy = await this.vacancies.find(command);
    vacancy.removeAttachment(command.fileId);
    await this.vacancies.persist(vacancy);
  }

  @Transactional()
  async renamePositionVacancyAttachment(command: {
    fileId: string;
    magistratId: string;
    name: string;
  }): Promise<void> {
    const vacancy = await this.vacancies.find(command);
    vacancy.renameAttachment(command.fileId, command.name);
    await this.vacancies.persist(vacancy);
  }

  @Transactional()
  async withdrawPositionVacancy(command: { magistratId: string }): Promise<void> {
    const vacancy = await this.vacancies.find(command);
    vacancy.withdraw();
    await this.vacancies.persist(vacancy);
  }

  @Transactional()
  async writeCourtComment(command: { authorId: string; comment: string; courtId: string }): Promise<void> {
    const comment = await this.comments.findOfCourt(command);
    comment.write(command);
    await this.comments.persist(comment);
  }

  @Transactional()
  async writePositionComment(command: {
    authorId: string;
    comment: string;
    magistratId: string;
  }): Promise<void> {
    const comment = await this.comments.findOfHolder(command);
    comment.write(command);
    await this.comments.persist(comment);
  }
}

function courtOfCassationPoolPostOf({ chamber, position, profiledPostId }: CourtOfCassationPost): PoolPost {
  // a profiled post has no chamber: the address of the pool names one or the other
  if (profiledPostId && chamber) throw new NotFoundException();
  return profiledPostId ? { position, profiledPostId } : { chamber, position };
}
