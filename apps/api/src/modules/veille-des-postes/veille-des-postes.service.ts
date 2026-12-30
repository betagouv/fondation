import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException, type StreamableFile } from '@nestjs/common';

import type { DateOnly } from '../../utils/date-only';
import { AppelsACandidaturesService } from '../appels-a-candidatures/appels-a-candidatures.service';
import type { CourDeCassationVivierPoste } from '../appels-a-candidatures/domain/vivier';
import type { VivierPoste, VivierQuery } from '../appels-a-candidatures/infrastructure/finders/vivier.finder';
import type { ListedVivierDto } from '../appels-a-candidatures/infrastructure/queries/list-vivier.query';
import { Pagination } from '../framework/pagination';
import { Sortable } from '../framework/sorting';
import type { CourDeCassationFonction } from '../shared/cour-de-cassation-fonction.enum';

import type { AlertDeadline, PosteAlert } from './domain/poste-alert';
import type { PosteStatus } from './domain/poste-status';
import type { VacancyReason } from './domain/poste-vacancy';
import type { VeilleDesPostesReader } from './domain/veille-des-postes-reader';
import type {
  ListCourDAppelFirstPresidentsDto,
  ListCourDeCassationHoldersDto,
  ListTribunalJudiciairePresidentsDto,
} from './infrastructure/dtos/veille-des-postes.dto';
import {
  FindPosteCommentQuery,
  FoundPosteCommentDto,
} from './infrastructure/queries/find-poste-comment.query';
import {
  FindPosteVacancyQuery,
  FoundPosteVacancyDto,
} from './infrastructure/queries/find-poste-vacancy.query';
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
  OpenedPosteVacancyAttachmentDto,
  OpenPosteVacancyAttachmentQuery,
} from './infrastructure/queries/open-poste-vacancy-attachment.query';
import { PosteCommentRepository } from './infrastructure/repositories/poste-comment.repository';
import { PosteVacancyRepository } from './infrastructure/repositories/poste-vacancy.repository';

type StatusAndAlertFilters = {
  alerts: readonly PosteAlert[];
  deadlines: readonly AlertDeadline[];
  pagination: Pagination;
  search: string | undefined;
  statuses: readonly PosteStatus[];
};

type CourDeCassationPoste = CourDeCassationVivierPoste & { posteProfileId: string | null };

@Injectable()
export class VeilleDesPostesService {
  constructor(
    private readonly appelsACandidatures: AppelsACandidaturesService,
    private readonly comments: PosteCommentRepository,
    private readonly findPosteCommentQuery: FindPosteCommentQuery,
    private readonly findPosteVacancyQuery: FindPosteVacancyQuery,
    private readonly listCourDAppelFirstPresidentsQuery: ListCourDAppelFirstPresidentsQuery,
    private readonly listCourDeCassationHoldersQuery: ListCourDeCassationHoldersQuery,
    private readonly listTribunalJudiciairePresidentsQuery: ListTribunalJudiciairePresidentsQuery,
    private readonly openPosteVacancyAttachmentQuery: OpenPosteVacancyAttachmentQuery,
    private readonly vacancies: PosteVacancyRepository,
  ) {}

  @Transactional()
  async declarePosteVacancy(command: {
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
    reader: VeilleDesPostesReader;
  }): Promise<FoundPosteCommentDto> {
    return this.findPosteCommentQuery.handle(query);
  }

  findPosteComment(query: {
    magistratId: string;
    reader: VeilleDesPostesReader;
  }): Promise<FoundPosteCommentDto> {
    return this.findPosteCommentQuery.handle(query);
  }

  findPosteVacancy(query: {
    magistratId: string;
    reader: VeilleDesPostesReader;
  }): Promise<FoundPosteVacancyDto> {
    return this.findPosteVacancyQuery.handle(query);
  }

  listVivierOfJuridiction(
    query: VivierQuery & { juridictionId: string; pagination: Pagination },
  ): Promise<ListedVivierDto> {
    return this.appelsACandidatures.internalListVivier({
      ...query,
      poste: { juridictionId: query.juridictionId },
    });
  }

  listVivierOfJuridictionAsExcel(query: VivierQuery & { juridictionId: string }): Promise<StreamableFile> {
    return this.appelsACandidatures.internalListVivierAsExcel({
      ...query,
      poste: { juridictionId: query.juridictionId },
    });
  }

  listVivierOfCourDeCassation(
    query: VivierQuery & CourDeCassationPoste & { pagination: Pagination },
  ): Promise<ListedVivierDto> {
    return this.appelsACandidatures.internalListVivier({
      ...query,
      poste: courDeCassationVivierPosteOf(query),
    });
  }

  listVivierOfCourDeCassationAsExcel(query: VivierQuery & CourDeCassationPoste): Promise<StreamableFile> {
    return this.appelsACandidatures.internalListVivierAsExcel({
      ...query,
      poste: courDeCassationVivierPosteOf(query),
    });
  }

  listCourDAppelFirstPresidents(
    query: StatusAndAlertFilters & {
      reader: VeilleDesPostesReader;
      sorting: Sortable<ListCourDAppelFirstPresidentsDto>;
    },
  ): Promise<ListedCourDAppelFirstPresidentsDto> {
    return this.listCourDAppelFirstPresidentsQuery.handle(query);
  }

  listCourDeCassationHolders(
    query: StatusAndAlertFilters & {
      fonctions: readonly CourDeCassationFonction[];
      reader: VeilleDesPostesReader;
      sorting: Sortable<ListCourDeCassationHoldersDto>;
    },
  ): Promise<ListedCourDeCassationHoldersDto> {
    return this.listCourDeCassationHoldersQuery.handle(query);
  }

  listTribunalJudiciairePresidents(
    query: StatusAndAlertFilters & {
      reader: VeilleDesPostesReader;
      ressorts: readonly string[];
      sorting: Sortable<ListTribunalJudiciairePresidentsDto>;
    },
  ): Promise<ListedTribunalJudiciairePresidentsDto> {
    return this.listTribunalJudiciairePresidentsQuery.handle(query);
  }

  openPosteVacancyAttachment(query: {
    fileId: string;
    magistratId: string;
  }): Promise<OpenedPosteVacancyAttachmentDto> {
    return this.openPosteVacancyAttachmentQuery.handle(query);
  }

  @Transactional()
  async removePosteVacancyAttachment(command: { fileId: string; magistratId: string }): Promise<void> {
    const vacancy = await this.vacancies.find(command);
    vacancy.removeAttachment(command.fileId);
    await this.vacancies.persist(vacancy);
  }

  @Transactional()
  async renamePosteVacancyAttachment(command: {
    fileId: string;
    magistratId: string;
    name: string;
  }): Promise<void> {
    const vacancy = await this.vacancies.find(command);
    vacancy.renameAttachment(command.fileId, command.name);
    await this.vacancies.persist(vacancy);
  }

  @Transactional()
  async withdrawPosteVacancy(command: { magistratId: string }): Promise<void> {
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
  async writePosteComment(command: {
    authorId: string;
    comment: string;
    magistratId: string;
  }): Promise<void> {
    const comment = await this.comments.findOfHolder(command);
    comment.write(command);
    await this.comments.persist(comment);
  }
}

function courDeCassationVivierPosteOf({
  chamber,
  fonction,
  posteProfileId,
}: CourDeCassationPoste): VivierPoste {
  // a profiled poste has no chamber: the address of the vivier names one or the other
  if (posteProfileId && chamber) throw new NotFoundException();
  return posteProfileId ? { fonction, posteProfileId } : { chamber, fonction };
}
