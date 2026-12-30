import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { isDefined } from '../../../../utils/is-defined';
import { Db } from '../../../framework/database';
import { Files } from '../../../framework/files';
import { FILE_MIME_TYPES, filenameToMimeType } from '../../../framework/files/mime-type';
import type { Impersonation } from '../../../shared/policies/personal-content.policies';
import type { RoleEnum } from '../../../shared/role.enum';
import { Synthese } from '../domain/synthese';

import { DetailedSyntheseDto, DetailSyntheseQuery } from './queries/detail-synthese.query';
import {
  GeneratedSyntheseAttachmentPublicUrlDto,
  GetSyntheseAttachmentUrlQuery,
} from './queries/get-synthese-attachment-url.query';
import { ListedSyntheseReadersDto, ListSyntheseReadersQuery } from './queries/list-synthese-readers.query';
import { IncludedFilesInSyntheseContentDto } from './synthese.dto';
import { SyntheseRepository } from './synthese.repository';

@Injectable()
export class SyntheseService {
  constructor(
    private readonly syntheseRepository: SyntheseRepository,
    private readonly files: Files,
    private readonly db: Db,
    private readonly detailSyntheseQuery: DetailSyntheseQuery,
    private readonly generateAttachmentPublicUrlQuery: GetSyntheseAttachmentUrlQuery,
    private readonly listReadersQuery: ListSyntheseReadersQuery,
  ) {}

  @Transactional()
  async create(command: { sessionId: string; nominationFileId: string }): Promise<{ id: string }> {
    const synthese = Synthese.create({
      ...command,
      sessionIsArchived: await this.syntheseRepository.isSessionArchived(command),
    });
    await this.syntheseRepository.persist(synthese);
    return { id: synthese.id };
  }

  @Transactional()
  async attachFiles(command: {
    fileIds: readonly string[];
    nominationFileId: string;
    sessionId: string;
    user: { id: string; role: RoleEnum };
  }): Promise<void> {
    const synthese = await this.syntheseRepository.find(command);
    synthese.attachFiles(command);
    await this.syntheseRepository.persist(synthese);
  }

  @Transactional()
  async detachFiles(command: {
    fileIds: readonly string[];
    nominationFileId: string;
    sessionId: string;
    user: { id: string; role: RoleEnum };
  }): Promise<void> {
    const synthese = await this.syntheseRepository.find(command);
    synthese.detachFiles({
      ...command,
      isNominationFileLocked: await this.syntheseRepository.isNominationFileLocked(command),
    });
    await this.syntheseRepository.persist(synthese);
  }

  @Transactional()
  async renameFile(command: {
    fileId: string;
    name: string;
    nominationFileId: string;
    sessionId: string;
    user: { id: string; role: RoleEnum };
  }): Promise<void> {
    const synthese = await this.syntheseRepository.find(command);
    synthese.renameFile({
      ...command,
      isNominationFileLocked: await this.syntheseRepository.isNominationFileLocked(command),
    });
    await this.syntheseRepository.persist(synthese);
  }

  async includeFilesIntoContent(command: {
    files: readonly { id: string; name: string }[];
    nominationFileId: string;
    sessionId: string;
    user: { id: string; role: RoleEnum };
  }): Promise<IncludedFilesInSyntheseContentDto> {
    await this.db.withTransaction(async () => {
      const synthese = await this.syntheseRepository.find(command);
      synthese.includeFilesIntoContent({
        fileIds: command.files.map(({ id }) => id),
        user: command.user,
      });
      await this.syntheseRepository.persist(synthese);
    });

    const urls = await this.files.getPublicUrls(command.files.map(({ id }) => id));
    const items = Object.entries(urls)
      .map(([id, url]) => {
        const existingFile = command.files.find((f) => f.id === id);
        if (!existingFile) return undefined;

        return {
          id,
          name: existingFile.name,
          type: filenameToMimeType(existingFile.name) ?? FILE_MIME_TYPES.bin,
          url: url.toString(),
        };
      })
      .filter(isDefined);

    return { items };
  }

  @Transactional()
  async writeContent(command: {
    content: string;
    nominationFileId: string;
    sessionId: string;
    user: { id: string; role: RoleEnum };
  }): Promise<void> {
    const synthese = await this.syntheseRepository.find(command);
    synthese.writeContent(command);
    await this.syntheseRepository.persist(synthese);
  }

  @Transactional()
  async updateReadersList(command: {
    nominationFileId: string;
    readerIds: readonly string[];
    sessionId: string;
    userId: string;
  }): Promise<void> {
    const synthese = await this.syntheseRepository.find(command);
    const { items: availableUsers } = await this.listReadersQuery.handle(command);
    synthese.updateReadersList({
      availableUserIds: new Set(availableUsers.map(({ id }) => id)),
      readerIds: command.readerIds,
    });

    await this.syntheseRepository.persist(synthese);
  }

  @Transactional()
  detailSynthese(query: {
    impersonation: Impersonation | undefined;
    nominationFileId: string;
    role: RoleEnum;
    sessionId: string;
    userId: string;
  }): Promise<DetailedSyntheseDto> {
    return this.detailSyntheseQuery.handle(query);
  }

  generateSyntheseAttachmentPublicUrl(query: {
    fileId: string;
    nominationFileId: string;
    sessionId: string;
    user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum };
  }): Promise<GeneratedSyntheseAttachmentPublicUrlDto> {
    return this.generateAttachmentPublicUrlQuery.handle(query);
  }

  @Transactional()
  listReaders(query: {
    nominationFileId: string;
    sessionId: string;
    userId: string;
  }): Promise<ListedSyntheseReadersDto> {
    return this.listReadersQuery.handle(query);
  }
}
