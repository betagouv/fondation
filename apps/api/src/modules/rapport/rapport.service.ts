import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { isDefined } from '../../utils/is-defined';
import { Files } from '../framework/files';
import { StoredFile } from '../framework/files/multipart/multipart.types';
import { FormationEnum } from '../shared/formation.enum';
import type { Impersonation } from '../shared/policies/personal-content.policies';
import { RapportFileUsageEnum } from '../shared/rapport-file-usage.enum';
import { RapportStateEnum, type RapportStateCounts } from '../shared/rapport-state.enum';
import type { RoleEnum } from '../shared/role.enum';

import { AttachedScreenshotsDto } from './infrastructure/dtos/rapport.dto';
import { MembreRapportStatesFinder } from './infrastructure/finders/membre-rapport-states.finder';
import { RapportOwnersFinder } from './infrastructure/finders/rapport-owners.finder';
import { type DetailedRapportDto, DetailRapportQuery } from './infrastructure/queries/detail-rapport.query';
import {
  type GeneratedRapportAttachmentUrlDto,
  GetRapportAttachmentUrlQuery,
} from './infrastructure/queries/get-rapport-attachment-url.query';
import {
  type ListedMembreSessionRapportsDto,
  ListMembreSessionRapportsQuery,
} from './infrastructure/queries/list-membre-session-rapports.query';
import {
  type FoundNominationFileMembresRapportDto,
  SearchNominationFileMembresRapportQuery,
} from './infrastructure/queries/search-nomination-file-membres-rapport.query';
import { RapportRepository } from './infrastructure/rapport.repository';
import { SessionRapportsRepository } from './infrastructure/session-rapports.repository';

@Injectable()
export class RapportService {
  constructor(
    private readonly rapportRepository: RapportRepository,
    private readonly sessionRapportsRepository: SessionRapportsRepository,
    private readonly getRapportAttachmentUrlQuery: GetRapportAttachmentUrlQuery,
    private readonly detailRapportQuery: DetailRapportQuery,
    private readonly listMembreSessionRapportsQuery: ListMembreSessionRapportsQuery,
    private readonly membreRapportStatesFinder: MembreRapportStatesFinder,
    private readonly rapportOwnersFinder: RapportOwnersFinder,
    private readonly searchNominationFileMembresRapportQuery: SearchNominationFileMembresRapportQuery,
    private readonly files: Files,
  ) {}

  @Transactional()
  async attachFiles(command: {
    fileUsage: RapportFileUsageEnum | undefined;
    files: readonly { id: string }[];
    impersonation: Impersonation | undefined;
    rapportId: string;
    userId: string;
  }): Promise<void> {
    const rapport = await this.rapportRepository.find({
      id: command.rapportId,
      impersonation: command.impersonation,
      rapporteurId: command.userId,
    });
    rapport.attachFiles({
      rapporteurId: command.userId,
      fileUsage: command.fileUsage ?? 'ATTACHMENT',
      files: command.files,
    });
    await this.rapportRepository.persist(rapport);
  }

  @Transactional()
  async detachAttachment(command: {
    fileId: string;
    impersonation: Impersonation | undefined;
    rapportId: string;
    userId: string;
  }): Promise<void> {
    const rapport = await this.rapportRepository.find({
      id: command.rapportId,
      impersonation: command.impersonation,
      rapporteurId: command.userId,
    });
    rapport.detachAttachment({ fileId: command.fileId });
    await this.rapportRepository.persist(rapport);
  }

  async attachScreenshots(command: {
    files: readonly StoredFile[];
    impersonation: Impersonation | undefined;
    rapportId: string;
    userId: string;
  }): Promise<AttachedScreenshotsDto> {
    await this.attachFiles({
      fileUsage: 'EMBEDDED_SCREENSHOT',
      files: command.files,
      impersonation: command.impersonation,
      rapportId: command.rapportId,
      userId: command.userId,
    });

    const urls = await this.files.getPublicUrls(command.files.map((file) => file.id));

    return {
      items: command.files
        .map((file) => {
          const url = urls[file.id]?.toString();
          if (!url) return undefined;

          return {
            url,
            id: file.id,
            name: file.name,
          };
        })
        .filter(isDefined),
    };
  }

  getAttachmentUrl(query: {
    fileId: string;
    rapportId: string;
    user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum };
  }): Promise<GeneratedRapportAttachmentUrlDto> {
    return this.getRapportAttachmentUrlQuery.handle(query);
  }

  detailRapport(query: {
    rapportId: string;
    user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum };
  }): Promise<DetailedRapportDto> {
    return this.detailRapportQuery.handle(query);
  }

  /** called by session within the publication transaction, for both to succeed or fail together */
  @Transactional(Propagation.Mandatory)
  async internalSyncRapportsWithAffectations(command: {
    affectations: readonly { nominationFileId: string; rapporteurId: string }[];
    formation: FormationEnum;
    sessionId: string;
  }): Promise<void> {
    const sessionRapports = await this.sessionRapportsRepository.find(command);
    sessionRapports.syncWith(command);
    await this.sessionRapportsRepository.persist(sessionRapports);
  }

  /** @internal the nomination file and the session of each rapport found, by its id */
  internalFindRapportOwners(query: {
    rapportIds: readonly string[];
  }): Promise<Map<string, { nominationFileId: string; sessionId: string }>> {
    return this.rapportOwnersFinder.find(query);
  }

  internalCountMembreRapportStates(query: {
    rapporteurId: string;
    sessionIds: readonly string[];
  }): Promise<Map<string, RapportStateCounts>> {
    return this.membreRapportStatesFinder.find(query);
  }

  listMembreSessionRapports(query: {
    sessionId: string;
    user: { id: string; role: RoleEnum };
  }): Promise<ListedMembreSessionRapportsDto> {
    return this.listMembreSessionRapportsQuery.handle(query);
  }

  searchNominationFileMembresRapport(query: {
    nominationFileId: string;
    sessionId: string;
    userId: string;
  }): Promise<FoundNominationFileMembresRapportDto> {
    return this.searchNominationFileMembresRapportQuery.handle(query);
  }

  @Transactional()
  async updateRapport(command: {
    data: {
      status: RapportStateEnum | undefined;
      comment: string | undefined;
    };
    impersonation: Impersonation | undefined;
    rapportId: string;
    rapporteurId: string;
  }) {
    const rapport = await this.rapportRepository.find({
      id: command.rapportId,
      impersonation: command.impersonation,
      rapporteurId: command.rapporteurId,
    });
    rapport.update({ data: command.data });

    await this.rapportRepository.persist(rapport);
  }

  @Transactional()
  async updateRuleValidation(command: {
    impersonation: Impersonation | undefined;
    isValidated: boolean;
    rapportId: string;
    rapporteurId: string;
    ruleId: string;
  }) {
    const rapport = await this.rapportRepository.find({
      id: command.rapportId,
      impersonation: command.impersonation,
      rapporteurId: command.rapporteurId,
    });
    rapport.updateRuleValidation({
      ruleId: command.ruleId,
      isValidated: command.isValidated,
    });

    await this.rapportRepository.persist(rapport);
  }
}
