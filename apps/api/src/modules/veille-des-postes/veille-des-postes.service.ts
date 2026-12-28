import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException, type StreamableFile } from '@nestjs/common';

import type { DateOnly } from '../../utils/date-only';
import { CallsForApplicationsService } from '../calls-for-applications/calls-for-applications.service';
import type { CourDeCassationVivierPost } from '../calls-for-applications/domain/vivier';
import type { VivierPost, VivierQuery } from '../calls-for-applications/infrastructure/finders/vivier.finder';
import type { ListedVivierDto } from '../calls-for-applications/infrastructure/queries/list-vivier.query';
import { Pagination } from '../framework/pagination';
import { Sortable } from '../framework/sorting';
import type { CourDeCassationPosition } from '../shared/cour-de-cassation-position.enum';

import type { AlertDeadline, PositionAlert } from './domain/position-alert';
import type { PositionStatus } from './domain/position-status';
import type { VacancyReason } from './domain/position-vacancy';
import type { VeilleReader } from './domain/veille-reader';
import type {
  ListCourDAppelFirstPresidentsDto,
  ListCourDeCassationHoldersDto,
  ListTribunalJudiciairePresidentsDto,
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
  ListCourDAppelFirstPresidentsQuery,
  ListedCourDAppelFirstPresidentsDto,
} from './infrastructure/queries/list-cour-d-appel-first-presidents.query';
import {
  ListCourDeCassationHoldersQuery,
  ListedCourDeCassationHoldersDto,
} from './infrastructure/queries/list-cour-de-cassation-holders.query';
import {
  ListedTribunalJudiciairePresidentsDto,
  ListTribunalJudiciairePresidentsQuery,
} from './infrastructure/queries/list-tribunal-judiciaire-presidents.query';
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

type CourDeCassationPost = CourDeCassationVivierPost & { profiledPostId: string | null };

@Injectable()
export class VeilleDesPostesService {
  constructor(
    private readonly callsForApplications: CallsForApplicationsService,
    private readonly comments: PositionCommentRepository,
    private readonly findPositionCommentQuery: FindPositionCommentQuery,
    private readonly findPositionVacancyQuery: FindPositionVacancyQuery,
    private readonly listCourDAppelFirstPresidentsQuery: ListCourDAppelFirstPresidentsQuery,
    private readonly listCourDeCassationHoldersQuery: ListCourDeCassationHoldersQuery,
    private readonly listTribunalJudiciairePresidentsQuery: ListTribunalJudiciairePresidentsQuery,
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

  findJuridictionComment(query: {
    juridictionId: string;
    reader: VeilleReader;
  }): Promise<FoundPositionCommentDto> {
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

  listVivierOfJuridiction(
    query: VivierQuery & { juridictionId: string; pagination: Pagination },
  ): Promise<ListedVivierDto> {
    return this.callsForApplications.internalListVivier({
      ...query,
      post: { juridictionId: query.juridictionId },
    });
  }

  listVivierOfJuridictionAsExcel(query: VivierQuery & { juridictionId: string }): Promise<StreamableFile> {
    return this.callsForApplications.internalListVivierAsExcel({
      ...query,
      post: { juridictionId: query.juridictionId },
    });
  }

  listVivierOfCourDeCassation(
    query: VivierQuery & CourDeCassationPost & { pagination: Pagination },
  ): Promise<ListedVivierDto> {
    return this.callsForApplications.internalListVivier({
      ...query,
      post: courDeCassationVivierPostOf(query),
    });
  }

  listVivierOfCourDeCassationAsExcel(query: VivierQuery & CourDeCassationPost): Promise<StreamableFile> {
    return this.callsForApplications.internalListVivierAsExcel({
      ...query,
      post: courDeCassationVivierPostOf(query),
    });
  }

  listCourDAppelFirstPresidents(
    query: StatusAndAlertFilters & {
      reader: VeilleReader;
      sorting: Sortable<ListCourDAppelFirstPresidentsDto>;
    },
  ): Promise<ListedCourDAppelFirstPresidentsDto> {
    return this.listCourDAppelFirstPresidentsQuery.handle(query);
  }

  listCourDeCassationHolders(
    query: StatusAndAlertFilters & {
      positions: readonly CourDeCassationPosition[];
      reader: VeilleReader;
      sorting: Sortable<ListCourDeCassationHoldersDto>;
    },
  ): Promise<ListedCourDeCassationHoldersDto> {
    return this.listCourDeCassationHoldersQuery.handle(query);
  }

  listTribunalJudiciairePresidents(
    query: StatusAndAlertFilters & {
      reader: VeilleReader;
      ressorts: readonly string[];
      sorting: Sortable<ListTribunalJudiciairePresidentsDto>;
    },
  ): Promise<ListedTribunalJudiciairePresidentsDto> {
    return this.listTribunalJudiciairePresidentsQuery.handle(query);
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
  async writeJuridictionComment(command: {
    authorId: string;
    comment: string;
    juridictionId: string;
  }): Promise<void> {
    const comment = await this.comments.findOfJuridiction(command);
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

function courDeCassationVivierPostOf({ chamber, position, profiledPostId }: CourDeCassationPost): VivierPost {
  // a profiled post has no chamber: the address of the vivier names one or the other
  if (profiledPostId && chamber) throw new NotFoundException();
  return profiledPostId ? { position, profiledPostId } : { chamber, position };
}
