import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, InternalServerErrorException, Logger, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { DateOnly, DateOnlyJson } from '../../../utils/date-only';
import { assertIsDefined } from '../../../utils/is-defined';
import { partition } from '../../../utils/iterables';
import { TimeOnly } from '../../../utils/time-only';
import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';
import { Files } from '../../framework/files';
import { Pagination } from '../../framework/pagination';
import { MembresService } from '../../membres';
import { SimpleAuthService } from '../../simple-auth';
import {
  OrdreDuJourFinder,
  FoundOrdresDuJourDto,
} from '../shared/infrastructure/finders/ordre-du-jour.finder';

import { NoticeDeRestitution, NoticeDeRestitutionAlreadyRestituee } from './domain/notice-de-restitution';
import { canEditNoticeDeRestitution } from './domain/notice-de-restitution.policies';
import {
  DetailedNoticeDeRestitutionMetadataDto,
  DetailsNoticeDeRestitutionMetadataQuery,
} from './infrastructure/queries/details-notice-de-restitution-metadata.query';
import { DetailsNoticeDeRestitutionPdfDocumentQuery } from './infrastructure/queries/details-notice-de-restitution-pdf-document.query';
import { FindNoticeDeRestitutionDocumentPdfQuery } from './infrastructure/queries/find-notice-de-restitution-document-pdf.query';
import { FindNoticeDeRestitutionDocumentQuery } from './infrastructure/queries/find-notice-de-restitution-document.query';
import {
  ListedNoticesDeRestitutionRestitueesDto,
  ListNoticesDeRestitutionRestitueesQuery,
} from './infrastructure/queries/list-notices-de-restitution-restituees.query';
import {
  ListedNoticesDeRestitutionToRestituerDto,
  ListNoticesDeRestitutionToRestituerQuery,
} from './infrastructure/queries/list-notices-de-restitution-to-restituer.query';
import { NoticeDeRestitutionRepository } from './infrastructure/repositories/notice-de-restitution.repository';
import {
  removeNoticeDeRestitutionMeetingSessionEndingTime,
  updateNoticeDeRestitutionMeetingSessionEndingTime,
  withEditedNoticeDeRestitutionContent,
} from './infrastructure/services/renderers/notice-de-restitution.html';
import { ValidateNoticeDeRestitutionUseCase } from './infrastructure/use-cases/validate-notice-de-restitution.use-case';

@Injectable()
export class NoticesDeRestitutionService {
  private readonly logger = new Logger(NoticesDeRestitutionService.name);

  constructor(
    private readonly clock: Clock,
    private readonly files: Files,
    private readonly ordreDuJourFinder: OrdreDuJourFinder,
    private readonly detailsNoticeDeRestitutionMetadataQuery: DetailsNoticeDeRestitutionMetadataQuery,
    private readonly detailsNoticeDeRestitutionPdfDocumentQuery: DetailsNoticeDeRestitutionPdfDocumentQuery,
    private readonly findNoticeDeRestitutionDocumentPdfQuery: FindNoticeDeRestitutionDocumentPdfQuery,
    private readonly findNoticeDeRestitutionDocumentQuery: FindNoticeDeRestitutionDocumentQuery,
    private readonly noticeDeRestitutionRepository: NoticeDeRestitutionRepository,
    private readonly listNoticesDeRestitutionToRestituerQuery: ListNoticesDeRestitutionToRestituerQuery,
    private readonly listNoticesDeRestitutionRestitueesQuery: ListNoticesDeRestitutionRestitueesQuery,
    private readonly validateNoticeDeRestitutionUseCase: ValidateNoticeDeRestitutionUseCase,
    private readonly auth: SimpleAuthService,
    private readonly db: Db,

    private readonly membres: MembresService,
  ) {}

  findNoticeDeRestitutionOrdresDuJour(query: {
    ignoreNoticeDeRestitutionId: string | undefined;
  }): Promise<FoundOrdresDuJourDto> {
    return this.ordreDuJourFinder.findAwaitingNoticeDeRestitution(query);
  }

  detailsNoticeDeRestitutionMetadata(query: { id: string }): Promise<DetailedNoticeDeRestitutionMetadataDto> {
    return this.detailsNoticeDeRestitutionMetadataQuery.handle(query);
  }

  @Transactional()
  async createNoticeDeRestitution(command: {
    absentMembres: readonly string[];
    authorId: string;
    date: DateOnlyJson;
    hasRenunciation: boolean;
    ordresDuJour: { id: string; comment: string | null }[];
    presidentDeSeanceId: string;
    representantDsjId: string;
    secretaireDeSeanceId: string;
    time: TimeOnly;
  }): Promise<{ id: string }> {
    const commentByOrdreDuJourId = new Map(command.ordresDuJour.map((a) => [a.id, a] as const));
    const ordreDuJourIds = new Set(commentByOrdreDuJourId.keys());
    const { items } = await this.ordreDuJourFinder.findAwaitingNoticeDeRestitution({ ids: ordreDuJourIds });

    if (items.length !== ordreDuJourIds.size) throw new NotFoundException();

    const ordresDuJour = items.map((item) => {
      const found = commentByOrdreDuJourId.get(item.id);
      return { ...item, comment: found?.comment?.trim() || null };
    });

    const { formation } = assertIsDefined(ordresDuJour[0]);
    const membres = await this.membres.internalFindMembresByFormation({
      formation,
    });

    const [[presidentDeSeance], allMembres] = partition(membres, (m) => m.id === command.presidentDeSeanceId);
    if (!presidentDeSeance) {
      this.logger.error(`unknown presidentDeSeance id ${command.presidentDeSeanceId}`);
      throw new NotFoundException();
    }

    const absentMembresSet = new Set(command.absentMembres);
    const noticeDeRestitutionMembres = allMembres.map((membre) => ({
      id: membre.id,
      isAbsent: absentMembresSet.has(membre.id),
    }));

    const secretaireDeSeance = await this.auth.detailsUser({
      impersonationId: undefined,
      userId: command.secretaireDeSeanceId,
    });

    const noticeDeRestitution = NoticeDeRestitution.create({
      authorId: command.authorId,
      date: DateOnly.fromJson(command.date),
      hasRenunciation: command.hasRenunciation,
      membres: noticeDeRestitutionMembres,
      ordresDuJour,
      presidentDeSeance,
      representantDsjId: command.representantDsjId,
      // oxlint-disable-next-line typescript/no-misused-spread
      secretaireDeSeance: { ...secretaireDeSeance, id: secretaireDeSeance.userId },
      time: command.time,
    });

    await this.noticeDeRestitutionRepository.persist(noticeDeRestitution);

    return { id: noticeDeRestitution.id };
  }

  @Transactional()
  async updateNoticeDeRestitution(command: {
    absentMembres: readonly string[];
    authorId: string;
    date: DateOnlyJson;
    hasRenunciation: boolean;
    id: string;
    ordresDuJour: { id: string; comment: string | null }[];
    presidentDeSeanceId: string;
    representantDsjId: string;
    secretaireDeSeanceId: string;
    time: TimeOnly;
  }): Promise<void> {
    const noticeDeRestitution = await this.noticeDeRestitutionRepository.find({ id: command.id });

    const commentByOrdreDuJourId = new Map(command.ordresDuJour.map((a) => [a.id, a] as const));
    const ordreDuJourIds = new Set(commentByOrdreDuJourId.keys());
    const { items } = await this.ordreDuJourFinder.findAwaitingNoticeDeRestitution({
      ids: ordreDuJourIds,
      ignoreNoticeDeRestitutionId: command.id,
    });

    if (items.length !== ordreDuJourIds.size) throw new NotFoundException();

    const ordresDuJour = items.map((item) => {
      const found = commentByOrdreDuJourId.get(item.id);
      return { ...item, comment: found?.comment || null };
    });

    const { formation } = assertIsDefined(ordresDuJour[0]);
    const membres = await this.membres.internalFindMembresByFormation({
      formation,
      includeIds: noticeDeRestitution.recordedMembreIds,
    });

    const [[presidentDeSeance], allMembres] = partition(membres, (m) => m.id === command.presidentDeSeanceId);

    if (!presidentDeSeance) {
      this.logger.error(`unknown presidentDeSeance id ${command.presidentDeSeanceId}`);
      throw new NotFoundException();
    }

    const absentMembresSet = new Set(command.absentMembres);
    const noticeDeRestitutionMembres = allMembres.map((m) => ({
      id: m.id,
      isAbsent: absentMembresSet.has(m.id),
    }));

    const secretaireDeSeance = await this.auth.detailsUser({
      impersonationId: undefined,
      userId: command.secretaireDeSeanceId,
    });

    noticeDeRestitution.update({
      authorId: command.authorId,
      date: DateOnly.fromJson(command.date),
      hasRenunciation: command.hasRenunciation,
      membres: noticeDeRestitutionMembres,
      ordresDuJour,
      presidentDeSeance,
      representantDsjId: command.representantDsjId,
      // oxlint-disable-next-line typescript/no-misused-spread
      secretaireDeSeance: { ...secretaireDeSeance, id: secretaireDeSeance.userId },
      time: command.time,
    });

    await this.noticeDeRestitutionRepository.persist(noticeDeRestitution);
  }

  @Transactional()
  async deleteNoticeDeRestitution(command: { id: string }): Promise<void> {
    const noticeDeRestitution = await this.noticeDeRestitutionRepository.find({ id: command.id });

    noticeDeRestitution.delete();

    await this.noticeDeRestitutionRepository.persist(noticeDeRestitution);
  }

  findNoticeDeRestitutionDocument(query: { id: string }): Promise<string> {
    return this.findNoticeDeRestitutionDocumentQuery.handle(query);
  }

  validateNoticeDeRestitution(command: { id: string; validatorId: string }): Promise<void> {
    return this.validateNoticeDeRestitutionUseCase.handle(command);
  }

  listNoticesDeRestitutionToRestituer(): Promise<ListedNoticesDeRestitutionToRestituerDto> {
    return this.listNoticesDeRestitutionToRestituerQuery.handle();
  }

  listNoticesDeRestitutionRestituees(query: {
    pagination: Pagination;
  }): Promise<ListedNoticesDeRestitutionRestitueesDto> {
    return this.listNoticesDeRestitutionRestitueesQuery.handle(query);
  }

  async restituerNoticeDeRestitution(command: {
    id: string;
    endTime: TimeOnly;
    restitutionAuthorId: string;
  }): Promise<void> {
    await this.db.withTransaction(async () => {
      const noticeDeRestitution = await this.noticeDeRestitutionRepository.find({ id: command.id });
      noticeDeRestitution.restituer({
        endTime: command.endTime,
        restitutionAuthorId: command.restitutionAuthorId,
      });
      await this.noticeDeRestitutionRepository.persist(noticeDeRestitution);

      const storedNoticeDeRestitution = await this.db.tx.noticeDeRestitution.findUnique({
        select: { html: true } satisfies Prisma.NoticeDeRestitutionSelect,
        where: { id: command.id },
      });

      if (!storedNoticeDeRestitution || !storedNoticeDeRestitution.html) {
        this.logger.error(`tried updating the template of unknown noticeDeRestitution`);
        throw new InternalServerErrorException();
      }

      const updatedHtml = updateNoticeDeRestitutionMeetingSessionEndingTime({
        html: storedNoticeDeRestitution.html,
        meetingSessionEndingTime: command.endTime,
      });

      await this.db.tx.noticeDeRestitution.update({
        data: { html: updatedHtml },
        where: { id: command.id },
      });
    });

    await this.findNoticeDeRestitutionDocumentPdfQuery.renew({ id: command.id });
  }

  async cancelRestitution(command: { id: string }): Promise<void> {
    await this.db.withTransaction(async () => {
      const noticeDeRestitution = await this.noticeDeRestitutionRepository.find({ id: command.id });
      noticeDeRestitution.cancelRestitution();
      await this.noticeDeRestitutionRepository.persist(noticeDeRestitution);

      const { html } = await this.db.tx.noticeDeRestitution.findUniqueOrThrow({
        select: { html: true } satisfies Prisma.NoticeDeRestitutionSelect,
        where: { id: command.id },
      });

      await this.db.tx.noticeDeRestitution.update({
        data: {
          html: removeNoticeDeRestitutionMeetingSessionEndingTime({
            html: assertIsDefined(html, 'a notice restituée holds the text it was read with'),
          }),
        },
        where: { id: command.id },
      });
    });

    await this.findNoticeDeRestitutionDocumentPdfQuery.renew({ id: command.id });
  }

  async detailsNoticeDeRestitutionPdfDocument(query: { id: string }): Promise<{ id: string; url: string }> {
    return this.detailsNoticeDeRestitutionPdfDocumentQuery.handle(query);
  }

  async resetNoticeDeRestitutionDocument(command: { authorId: string; id: string }): Promise<void> {
    const noticeDeRestitution = await this.db.tx.noticeDeRestitution.findUnique({
      select: {
        hasRestitution: true,
        pdf: { select: { id: true, path: true } },
      } satisfies Prisma.NoticeDeRestitutionSelect,
      where: { id: command.id },
    });
    if (!noticeDeRestitution) throw new NotFoundException();
    if (!canEditNoticeDeRestitution(noticeDeRestitution)) throw new NoticeDeRestitutionAlreadyRestituee();

    await this.db.tx.noticeDeRestitution.update({
      data: {
        html: null,
        isManuallyEdited: false,
        pdfId: null,
        updatedAt: this.clock.now(),
        updatedBy: command.authorId,
      },
      where: { id: command.id },
    });

    if (noticeDeRestitution.pdf) this.files.delete([noticeDeRestitution.pdf]);
  }

  async updateNoticeDeRestitutionHtml(command: {
    authorId: string;
    html: Buffer;
    id: string;
  }): Promise<void> {
    const noticeDeRestitution = await this.db.tx.noticeDeRestitution.findUnique({
      select: {
        hasRestitution: true,
        pdf: { select: { id: true, path: true } },
      } satisfies Prisma.NoticeDeRestitutionSelect,
      where: { id: command.id },
    });
    if (!noticeDeRestitution) throw new NotFoundException();
    if (!canEditNoticeDeRestitution(noticeDeRestitution)) throw new NoticeDeRestitutionAlreadyRestituee();

    const html = await this.findNoticeDeRestitutionDocumentQuery.handle({ forceNew: true, id: command.id });
    await this.db.tx.noticeDeRestitution.update({
      data: {
        html: withEditedNoticeDeRestitutionContent({ edited: command.html.toString('utf-8'), html }),
        isManuallyEdited: true,
        pdfId: null,
        updatedAt: this.clock.now(),
        updatedBy: command.authorId,
      },
      where: { id: command.id },
    });

    if (noticeDeRestitution.pdf) this.files.delete([noticeDeRestitution.pdf]);
  }
}
