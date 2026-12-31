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
import type { VacanceReason } from './domain/vacance-poste';
import type { VeilleDesPostesReader } from './domain/veille-des-postes-reader';
import type {
  ListMagistratsCourDeCassationDto,
  ListPremiersPresidentsCourDAppelDto,
  ListPresidentsTribunalJudiciaireDto,
} from './infrastructure/dtos/veille-des-postes.dto';
import {
  FindPosteCommentQuery,
  FoundPosteCommentDto,
} from './infrastructure/queries/find-poste-comment.query';
import {
  FindVacancePosteQuery,
  FoundVacancePosteDto,
} from './infrastructure/queries/find-vacance-poste.query';
import {
  ListedMagistratsCourDeCassationDto,
  ListMagistratsCourDeCassationQuery,
} from './infrastructure/queries/list-magistrats-cour-de-cassation.query';
import {
  ListedPremiersPresidentsCourDAppelDto,
  ListPremiersPresidentsCourDAppelQuery,
} from './infrastructure/queries/list-premiers-presidents-cour-d-appel.query';
import {
  ListedPresidentsTribunalJudiciaireDto,
  ListPresidentsTribunalJudiciaireQuery,
} from './infrastructure/queries/list-presidents-tribunal-judiciaire.query';
import {
  OpenedVacancePosteAttachmentDto,
  OpenVacancePosteAttachmentQuery,
} from './infrastructure/queries/open-vacance-poste-attachment.query';
import { PosteCommentRepository } from './infrastructure/repositories/poste-comment.repository';
import { VacancePosteRepository } from './infrastructure/repositories/vacance-poste.repository';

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
    private readonly findVacancePosteQuery: FindVacancePosteQuery,
    private readonly listPremiersPresidentsCourDAppelQuery: ListPremiersPresidentsCourDAppelQuery,
    private readonly listMagistratsCourDeCassationQuery: ListMagistratsCourDeCassationQuery,
    private readonly listPresidentsTribunalJudiciaireQuery: ListPresidentsTribunalJudiciaireQuery,
    private readonly openVacancePosteAttachmentQuery: OpenVacancePosteAttachmentQuery,
    private readonly vacances: VacancePosteRepository,
  ) {}

  @Transactional()
  async declareVacancePoste(command: {
    authorId: string;
    files: readonly { id: string }[];
    magistratId: string;
    posteId: number;
    reason: VacanceReason;
    reasonDetail: string | null;
    startDate: DateOnly;
  }): Promise<void> {
    const vacance = await this.vacances.find(command);
    vacance.declare({ ...command, fileIds: command.files.map(({ id }) => id) });
    await this.vacances.persist(vacance);
  }

  findJuridictionComment(query: {
    juridictionId: string;
    reader: VeilleDesPostesReader;
  }): Promise<FoundPosteCommentDto> {
    return this.findPosteCommentQuery.handle(query);
  }

  findPosteComment(query: {
    magistratId: string;
    posteId: number;
    reader: VeilleDesPostesReader;
  }): Promise<FoundPosteCommentDto> {
    return this.findPosteCommentQuery.handle(query);
  }

  findVacancePoste(query: {
    magistratId: string;
    posteId: number;
    reader: VeilleDesPostesReader;
  }): Promise<FoundVacancePosteDto> {
    return this.findVacancePosteQuery.handle(query);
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

  listPremiersPresidentsCourDAppel(
    query: StatusAndAlertFilters & {
      reader: VeilleDesPostesReader;
      sorting: Sortable<ListPremiersPresidentsCourDAppelDto>;
    },
  ): Promise<ListedPremiersPresidentsCourDAppelDto> {
    return this.listPremiersPresidentsCourDAppelQuery.handle(query);
  }

  listMagistratsCourDeCassation(
    query: StatusAndAlertFilters & {
      fonctions: readonly CourDeCassationFonction[];
      reader: VeilleDesPostesReader;
      sorting: Sortable<ListMagistratsCourDeCassationDto>;
    },
  ): Promise<ListedMagistratsCourDeCassationDto> {
    return this.listMagistratsCourDeCassationQuery.handle(query);
  }

  listPresidentsTribunalJudiciaire(
    query: StatusAndAlertFilters & {
      reader: VeilleDesPostesReader;
      ressorts: readonly string[];
      sorting: Sortable<ListPresidentsTribunalJudiciaireDto>;
    },
  ): Promise<ListedPresidentsTribunalJudiciaireDto> {
    return this.listPresidentsTribunalJudiciaireQuery.handle(query);
  }

  openVacancePosteAttachment(query: {
    fileId: string;
    magistratId: string;
    posteId: number;
  }): Promise<OpenedVacancePosteAttachmentDto> {
    return this.openVacancePosteAttachmentQuery.handle(query);
  }

  @Transactional()
  async removeVacancePosteAttachment(command: {
    fileId: string;
    magistratId: string;
    posteId: number;
  }): Promise<void> {
    const vacance = await this.vacances.find(command);
    vacance.removeAttachment(command.fileId);
    await this.vacances.persist(vacance);
  }

  @Transactional()
  async renameVacancePosteAttachment(command: {
    fileId: string;
    magistratId: string;
    name: string;
    posteId: number;
  }): Promise<void> {
    const vacance = await this.vacances.find(command);
    vacance.renameAttachment(command.fileId, command.name);
    await this.vacances.persist(vacance);
  }

  @Transactional()
  async withdrawVacancePoste(command: { magistratId: string; posteId: number }): Promise<void> {
    const vacance = await this.vacances.find(command);
    vacance.withdraw();
    await this.vacances.persist(vacance);
    // the comment on a former magistrat of the Cour de cassation was kept for as long as their vacance
    await this.comments.deleteLapsedOfMagistrat(command);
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
    posteId: number;
  }): Promise<void> {
    const comment = await this.comments.findOfMagistrat(command);
    comment.write(command);
    await this.comments.persist(comment);
  }
}

function courDeCassationVivierPosteOf({
  chambre,
  fonction,
  posteProfileId,
}: CourDeCassationPoste): VivierPoste {
  // a profiled poste has no chambre: the address of the vivier names one or the other
  if (posteProfileId && chambre) throw new NotFoundException();
  return posteProfileId ? { fonction, posteProfileId } : { chambre, fonction };
}
