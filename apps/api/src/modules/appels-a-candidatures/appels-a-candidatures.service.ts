import { pipeline, type Readable } from 'node:stream';

import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, StreamableFile } from '@nestjs/common';

import { DateOnly } from '../../utils/date-only';
import { makeId } from '../../utils/id';
import { noop } from '../../utils/noop';
import { Clock } from '../framework/clock';
import { FILE_MIME_TYPES, Files, Objects } from '../framework/files';
import { Pagination } from '../framework/pagination';
import type { Sortable } from '../framework/sorting';
import type { CourDeCassationFonction } from '../shared/cour-de-cassation-fonction.enum';

import {
  AppelACandidatures,
  type AppelACandidaturesStatus,
  type AppelACandidaturesType,
  type PostePrecision,
  type TargetJuridictionType,
} from './domain/appel-a-candidatures';
import type { AppelACandidaturesAttachmentType } from './domain/appel-a-candidatures-attachments';
import type { Destinataire } from './domain/appel-a-candidatures-destinataires';
import type { AppelACandidaturesSignataire } from './domain/appel-a-candidatures-document';
import type { AppelACandidaturesPeriod } from './domain/appel-a-candidatures-period';
import type { AppelACandidaturesSortableColumn } from './domain/appel-a-candidatures-sorting';
import type { SentCandidature } from './domain/candidature';
import { CANDIDATURE_ATTACHMENT_MAX_BYTES, FileTooLarge, formatOf } from './domain/candidature-attachment';
import type { CandidatureState } from './domain/listed-candidature';
import type { RequestedTargetPoste } from './domain/target-poste';
import type { CourDeCassationVivier } from './domain/vivier';
import { AppelACandidaturesAttachmentsRepository } from './infrastructure/appel-a-candidatures-attachments.repository';
import { AppelACandidaturesDocumentRepository } from './infrastructure/appel-a-candidatures-document.repository';
import type { CreatedAppelACandidaturesDto } from './infrastructure/appel-a-candidatures.dto';
import { AppelACandidaturesRepository } from './infrastructure/appel-a-candidatures.repository';
import { checkedContent } from './infrastructure/attachment-content';
import { CandidatureAttachmentRepository } from './infrastructure/candidature-attachment.repository';
import { CandidatureSgCommentRepository } from './infrastructure/candidature-sg-comment.repository';
import { CandidatureRepository } from './infrastructure/candidature.repository';
import { AppelACandidaturesDocumentHtmlFinder } from './infrastructure/finders/appel-a-candidatures-document-html.finder';
import { AppelForCandidatesFinder } from './infrastructure/finders/appel-for-candidates.finder';
import { JuridictionCandidaturesFinder } from './infrastructure/finders/juridiction-candidatures.finder';
import { KnownJuridictionFinder } from './infrastructure/finders/known-juridiction.finder';
import { LoggedAppelsFinder } from './infrastructure/finders/logged-appels.finder';
import type { VivierPoste, VivierQuery } from './infrastructure/finders/vivier.finder';
import { PostesProfiles } from './infrastructure/postes-profiles';
import {
  FindAppelACandidaturesDocumentQuery,
  FoundAppelACandidaturesDocumentDto,
} from './infrastructure/queries/find-appel-a-candidatures-document.query';
import {
  FindAppelACandidaturesFormQuery,
  FoundAppelACandidaturesFormDto,
} from './infrastructure/queries/find-appel-a-candidatures-form.query';
import {
  FindAppelACandidaturesQuery,
  FoundAppelACandidaturesDto,
} from './infrastructure/queries/find-appel-a-candidatures.query';
import { FindCandidatureAttachmentQuery } from './infrastructure/queries/find-candidature-attachment.query';
import { FindCandidatureQuery, FoundCandidatureDto } from './infrastructure/queries/find-candidature.query';
import { FindPublishedAppelACandidaturesDocumentQuery } from './infrastructure/queries/find-published-appel-a-candidatures-document.query';
import {
  ListAppelACandidaturesAttachmentsQuery,
  ListedAppelACandidaturesAttachmentsDto,
} from './infrastructure/queries/list-appel-a-candidatures-attachments.query';
import {
  ListAppelACandidaturesPostesQuery,
  ListedAppelACandidaturesPostesDto,
} from './infrastructure/queries/list-appel-a-candidatures-postes.query';
import {
  ListAppelsACandidaturesQuery,
  ListedAppelsACandidaturesDto,
} from './infrastructure/queries/list-appels-a-candidatures.query';
import { ListCandidaturesAsExcelQuery } from './infrastructure/queries/list-candidatures-as-excel.query';
import {
  ListCandidaturesQuery,
  ListedCandidaturesDto,
} from './infrastructure/queries/list-candidatures.query';
import {
  ListedPublishedAppelsACandidaturesDto,
  ListPublishedAppelsACandidaturesQuery,
} from './infrastructure/queries/list-published-appels-a-candidatures.query';
import { ListVivierAsExcelQuery } from './infrastructure/queries/list-vivier-as-excel.query';
import { ListedVivierDto, ListVivierQuery } from './infrastructure/queries/list-vivier.query';
import {
  OpenAppelACandidaturesAttachmentQuery,
  OpenedAppelACandidaturesAttachmentDto,
} from './infrastructure/queries/open-appel-a-candidatures-attachment.query';
import { ValidateAppelACandidaturesDocumentUseCase } from './infrastructure/use-cases/validate-appel-a-candidatures-document.use-case';

@Injectable()
export class AppelsACandidaturesService {
  constructor(
    private readonly candidatureSgComments: CandidatureSgCommentRepository,
    private readonly candidatures: CandidatureRepository,
    private readonly attachments: CandidatureAttachmentRepository,
    private readonly appelAttachments: AppelACandidaturesAttachmentsRepository,
    private readonly appels: AppelACandidaturesRepository,
    private readonly appelsForCandidates: AppelForCandidatesFinder,
    private readonly clock: Clock,
    private readonly juridictionCandidatures: JuridictionCandidaturesFinder,
    private readonly documents: AppelACandidaturesDocumentRepository,
    private readonly files: Files,
    private readonly findCandidatureAttachmentQuery: FindCandidatureAttachmentQuery,
    private readonly findCandidatureQuery: FindCandidatureQuery,
    private readonly findAppelACandidaturesDocumentQuery: FindAppelACandidaturesDocumentQuery,
    private readonly findAppelACandidaturesFormQuery: FindAppelACandidaturesFormQuery,
    private readonly findAppelACandidaturesQuery: FindAppelACandidaturesQuery,
    private readonly findPublishedAppelACandidaturesDocumentQuery: FindPublishedAppelACandidaturesDocumentQuery,
    private readonly html: AppelACandidaturesDocumentHtmlFinder,
    private readonly listCandidaturesAsExcelQuery: ListCandidaturesAsExcelQuery,
    private readonly listCandidaturesQuery: ListCandidaturesQuery,
    private readonly listAppelACandidaturesAttachmentsQuery: ListAppelACandidaturesAttachmentsQuery,
    private readonly listAppelACandidaturesPostesQuery: ListAppelACandidaturesPostesQuery,
    private readonly listAppelsACandidaturesQuery: ListAppelsACandidaturesQuery,
    private readonly listPublishedAppelsACandidaturesQuery: ListPublishedAppelsACandidaturesQuery,
    private readonly listVivierAsExcelQuery: ListVivierAsExcelQuery,
    private readonly listVivierQuery: ListVivierQuery,
    private readonly loggedAppels: LoggedAppelsFinder,
    private readonly knownJuridictions: KnownJuridictionFinder,
    private readonly objects: Objects,
    private readonly openAppelACandidaturesAttachmentQuery: OpenAppelACandidaturesAttachmentQuery,
    private readonly postesProfiles: PostesProfiles,
    private readonly validateAppelACandidaturesDocumentUseCase: ValidateAppelACandidaturesDocumentUseCase,
  ) {}

  /** @internal */
  internalFindAppelLabels(query: {
    appelIds: readonly string[];
  }): Promise<Map<string, { deleted: boolean; label: string }>> {
    return this.loggedAppels.labels(query);
  }

  /** @internal */
  internalCountJuridictionCandidatures(query: {
    juridictionIds: readonly string[];
    on: DateOnly;
  }): Promise<Map<string, number>> {
    return this.juridictionCandidatures.countsByJuridiction(query);
  }

  /** @internal */
  internalCourDeCassationViviers(query: {
    on: DateOnly;
  }): Promise<Map<CourDeCassationFonction, CourDeCassationVivier[]>> {
    return this.juridictionCandidatures.courDeCassationViviers(query);
  }

  /** @internal */
  internalListVivier(
    query: VivierQuery & { pagination: Pagination; poste: VivierPoste; withComments: boolean },
  ): Promise<ListedVivierDto> {
    return this.listVivierQuery.handle(query);
  }

  /** @internal */
  internalListVivierAsExcel(query: VivierQuery & { poste: VivierPoste }): Promise<StreamableFile> {
    return this.listVivierAsExcelQuery.handle(query);
  }

  @Transactional()
  async createAppelACandidatures(command: {
    authorId: string;
    comment: string | null;
    deadline: DateOnly | null;
    lignesDirectricesDeGestionAdaptations: readonly string[];
    publishedOn: DateOnly | null;
    targetJuridictions: readonly string[];
    targetJuridictionTypes: readonly TargetJuridictionType[];
    targetPostes: readonly RequestedTargetPoste[];
    type: AppelACandidaturesType;
  }): Promise<CreatedAppelACandidaturesDto> {
    const appel = AppelACandidatures.create({
      ...command,
      createdOn: DateOnly.fromInstantInParis(this.clock.now()),
      knownJuridictions: await this.knownJuridictions.among(command.targetJuridictions),
      knownPostesProfiles: await this.postesProfiles.offered(),
    });
    await this.appels.persist(appel);

    return { id: appel.id };
  }

  @Transactional()
  withdrawPosteProfile(command: { authorId: string; id: string }): Promise<void> {
    return this.postesProfiles.withdraw(command);
  }

  @Transactional()
  restorePosteProfile(command: { id: string }): Promise<void> {
    return this.postesProfiles.restore(command);
  }

  @Transactional()
  async deleteAppelACandidatures(command: {
    actor: { id: string; isAdmin: boolean };
    id: string;
  }): Promise<void> {
    const appel = await this.appels.find(command);
    appel.delete(command.actor);
    await this.appels.persist(appel);
  }

  @Transactional()
  async deleteAppelACandidaturesDocument(command: {
    actor: { id: string; isAdmin: boolean };
    appelId: string;
  }): Promise<void> {
    const document = await this.documents.find(command);
    document.delete(await this.documents.actorOf(command.actor));
    await this.documents.persist(document);
  }

  findCandidature(query: { appelId: string; candidatureId: string }): Promise<FoundCandidatureDto> {
    return this.findCandidatureQuery.handle(query);
  }

  /** streamed outside any transaction: up to 100 MiB */
  findCandidatureAttachment(query: { appelId: string; candidatureId: string }): Promise<StreamableFile> {
    return this.findCandidatureAttachmentQuery.handle(query);
  }

  listAppelACandidaturesAttachments(query: {
    actor: { isAdmin: boolean };
    appelId: string;
  }): Promise<ListedAppelACandidaturesAttachmentsDto> {
    return this.listAppelACandidaturesAttachmentsQuery.handle({
      ...query,
      today: DateOnly.fromInstantInParis(this.clock.now()),
    });
  }

  openAppelACandidaturesAttachment(query: {
    appelId: string;
    fileId: string;
  }): Promise<OpenedAppelACandidaturesAttachmentDto> {
    return this.openAppelACandidaturesAttachmentQuery.handle(query);
  }

  @Transactional()
  async addAppelACandidaturesAttachments(command: {
    actor: { id: string; isAdmin: boolean };
    appelId: string;
    files: readonly { id: string; type: string }[];
    replacedFileId: string | null;
    type: AppelACandidaturesAttachmentType;
  }): Promise<void> {
    const attachments = await this.appelAttachments.find(command);
    attachments.add({
      actor: command.actor,
      files: command.files.map(({ id, type }) => ({ id, mimeType: type })),
      replacedFileId: command.replacedFileId,
      type: command.type,
    });
    await this.appelAttachments.persist(attachments);
  }

  @Transactional()
  async removeAppelACandidaturesAttachment(command: {
    actor: { id: string; isAdmin: boolean };
    appelId: string;
    fileId: string;
    signed: boolean;
  }): Promise<void> {
    const attachments = await this.appelAttachments.find(command);
    attachments.remove(command);
    await this.appelAttachments.persist(attachments);
  }

  @Transactional()
  async renameAppelACandidaturesAttachment(command: {
    actor: { id: string; isAdmin: boolean };
    appelId: string;
    fileId: string;
    name: string;
  }): Promise<void> {
    const attachments = await this.appelAttachments.find(command);
    attachments.rename(command);
    await this.appelAttachments.persist(attachments);
  }

  findAppelACandidatures(query: {
    actor: { isAdmin: boolean };
    id: string;
  }): Promise<FoundAppelACandidaturesDto> {
    return this.findAppelACandidaturesQuery.handle(query);
  }

  findAppelACandidaturesDocument(query: {
    actor: { id: string; isAdmin: boolean };
    appelId: string;
  }): Promise<FoundAppelACandidaturesDocumentDto> {
    return this.findAppelACandidaturesDocumentQuery.handle(query);
  }

  /** its text sits in the element marked data-editable-content */
  @Transactional()
  async findAppelACandidaturesDocumentHtml(query: { appelId: string }): Promise<string> {
    return (await this.html.find(query)).html;
  }

  @Transactional()
  findAppelACandidaturesForm(): Promise<FoundAppelACandidaturesFormDto> {
    return this.findAppelACandidaturesFormQuery.handle();
  }

  /** streamed outside any transaction: up to 50 MiB */
  findPublishedAppelACandidaturesDocument(query: {
    appelId: string;
    documentId: string;
  }): Promise<StreamableFile> {
    return this.findPublishedAppelACandidaturesDocumentQuery.handle(query);
  }

  @Transactional()
  async generateAppelACandidaturesDocument(command: {
    actor: { id: string; isAdmin: boolean };
    appelId: string;
    date: DateOnly;
    deadline: DateOnly | null;
    precisions: readonly PostePrecision[];
    publishedOn: DateOnly | null;
    signataire: AppelACandidaturesSignataire | null;
  }): Promise<void> {
    const { actor, appelId, ...metadata } = command;
    const document = await this.documents.find({ appelId });
    document.generate({
      ...metadata,
      actor: await this.documents.actorOf(actor),
      knownPostesProfiles: await this.postesProfiles.offered(),
      today: DateOnly.fromInstantInParis(this.clock.now()),
    });
    await this.documents.persist(document);
  }

  listCandidatures(query: {
    appelId: string;
    pagination: Pagination;
    posteId: string;
    status: CandidatureState | undefined;
  }): Promise<ListedCandidaturesDto> {
    return this.listCandidaturesQuery.handle(query);
  }

  listCandidaturesAsExcel(query: { appelId: string }): Promise<StreamableFile> {
    return this.listCandidaturesAsExcelQuery.handle(query);
  }

  listAppelACandidaturesPostes(query: { appelId: string }): Promise<ListedAppelACandidaturesPostesDto> {
    return this.listAppelACandidaturesPostesQuery.handle(query);
  }

  listAppelsACandidatures(query: {
    actor: { isAdmin: boolean };
    pagination: Pagination;
    period: AppelACandidaturesPeriod;
    sorting: Sortable<AppelACandidaturesSortableColumn>;
    statuses: readonly AppelACandidaturesStatus[];
    types: readonly AppelACandidaturesType[];
    years: readonly number[];
  }): Promise<ListedAppelsACandidaturesDto> {
    return this.listAppelsACandidaturesQuery.handle(query);
  }

  listPublishedAppelsACandidatures(): Promise<ListedPublishedAppelsACandidaturesDto> {
    return this.listPublishedAppelsACandidaturesQuery.handle();
  }

  /**
   * Stored outside any transaction, then recorded: of two sendings of the same attachment at the same time, the one
   * recorded second deletes its own copy
   */
  async receiveAttachment(sent: {
    content: Readable;
    contentLength: number | undefined;
    contentType: string | undefined;
    id: string;
  }): Promise<'IGNORED' | 'STORED'> {
    const format = formatOf(sent.contentType);
    if (sent.contentLength !== undefined && sent.contentLength > CANDIDATURE_ATTACHMENT_MAX_BYTES) {
      throw new FileTooLarge();
    }
    // the site sends the same file again when it missed the answer: never read nor compared
    if (await this.attachments.isReceived(sent)) return 'IGNORED';

    const fileId = makeId('FileId');
    const file = { id: fileId, path: ['candidatures', 'attachments', `${fileId}.${format}`] };
    const checked = checkedContent(format, CANDIDATURE_ATTACHMENT_MAX_BYTES);
    await this.objects
      .put(
        [
          {
            ...file,
            // destroys the request on a refusal, but leaves its connection open for the answer
            content: pipeline(sent.content, checked, noop),
            mime: FILE_MIME_TYPES[format],
            name: `${sent.id}.${format}`,
          },
        ],
        // one part of 5 MiB in memory at a time instead of 4: twenty sendings at once hold about 100 MiB, not 400
        { queueSize: 1 },
      )
      .catch((error: unknown) => {
        // the storage fails without telling why
        throw checked.refusal ?? error;
      });

    const added = await this.addAttachment({ fileId, id: sent.id, receivedAt: this.clock.now() }).catch(
      async (error: unknown) => {
        await this.deleteUnrecorded(file);
        throw error;
      },
    );
    if (added) return 'STORED';

    await this.deleteUnrecorded(file);
    return 'IGNORED';
  }

  @Transactional()
  async sendCandidature(sent: SentCandidature): Promise<'IGNORED' | 'STORED'> {
    // before reading the candidature: of two sendings close together, the second one reads what the first stored
    await this.appels.lock({ id: sent.appelId });
    const candidature = await this.candidatures.find(sent);
    candidature.receive(sent, {
      ...(await this.appelsForCandidates.find(sent)),
      attachmentReceived: sent.attachment !== null && (await this.attachments.isReceived(sent.attachment)),
      today: DateOnly.fromInstantInParis(this.clock.now()),
    });
    await this.candidatures.persist(candidature);

    return candidature.messages.length > 0 ? 'STORED' : 'IGNORED';
  }

  @Transactional()
  async writeCandidatureSgComment(command: {
    appelId: string;
    authorId: string;
    candidatureId: string;
    comment: string;
  }): Promise<void> {
    const comment = await this.candidatureSgComments.find(command);
    comment.write(command);
    await this.candidatureSgComments.persist(comment);
  }

  @Transactional()
  async updateAppelACandidatures(command: {
    actor: { id: string; isAdmin: boolean };
    comment: string | null;
    deadline: DateOnly | null;
    id: string;
    lignesDirectricesDeGestionAdaptations: readonly string[];
    publishedOn: DateOnly | null;
    targetJuridictions: readonly string[];
    targetJuridictionTypes: readonly TargetJuridictionType[];
    targetPostes: readonly RequestedTargetPoste[];
    type: AppelACandidaturesType;
  }): Promise<void> {
    const { id, ...update } = command;
    const appel = await this.appels.find({ id });
    appel.update({
      ...update,
      knownJuridictions: await this.knownJuridictions.among(command.targetJuridictions),
      knownPostesProfiles: await this.postesProfiles.offered(),
      today: DateOnly.fromInstantInParis(this.clock.now()),
    });
    await this.appels.persist(appel);
  }

  @Transactional()
  async updateAppelACandidaturesDocument(command: {
    actor: { id: string; isAdmin: boolean };
    appelId: string;
    date: DateOnly;
    deadline: DateOnly | null;
    precisions: readonly PostePrecision[];
    publishedOn: DateOnly | null;
    signataire: AppelACandidaturesSignataire | null;
  }): Promise<void> {
    const { actor, appelId, ...update } = command;
    const document = await this.documents.find({ appelId });
    document.update({
      ...update,
      actor: await this.documents.actorOf(actor),
      knownPostesProfiles: await this.postesProfiles.offered(),
      today: DateOnly.fromInstantInParis(this.clock.now()),
    });
    await this.documents.persist(document);
  }

  @Transactional()
  async changeAppelACandidaturesDocumentDestinataires(command: {
    actor: { id: string; isAdmin: boolean };
    appelId: string;
    destinataires: readonly Destinataire[];
  }): Promise<void> {
    const document = await this.documents.find(command);
    document.changeDestinataires({
      actor: await this.documents.actorOf(command.actor),
      destinataires: command.destinataires,
    });
    await this.documents.persist(document);
  }

  @Transactional()
  async updateAppelACandidaturesDocumentText(command: {
    actor: { id: string; isAdmin: boolean };
    appelId: string;
    html: string | null;
  }): Promise<void> {
    const document = await this.documents.find(command);
    document.editText({ actor: await this.documents.actorOf(command.actor), html: command.html });
    await this.documents.persist(document);
  }

  @Transactional()
  async publishAppelACandidatures(command: {
    actor: { id: string };
    deadline: DateOnly;
    id: string;
    publishedOn: DateOnly;
  }): Promise<void> {
    const appel = await this.appels.find(command);
    appel.publish({ ...command, today: DateOnly.fromInstantInParis(this.clock.now()) });
    await this.appels.persist(appel);
  }

  validateAppelACandidaturesDocument(command: {
    actor: { id: string; isAdmin: boolean };
    appelId: string;
  }): Promise<void> {
    return this.validateAppelACandidaturesDocumentUseCase.handle(command);
  }

  @Transactional()
  private addAttachment(attachment: { fileId: string; id: string; receivedAt: Date }): Promise<boolean> {
    return this.attachments.add(attachment);
  }

  // The object first: when the storage fails, its row stays and the nightly cleanup of the unused files deletes both
  private async deleteUnrecorded(file: { id: string; path: readonly string[] }): Promise<void> {
    await this.files.deleteNow([file]).catch(noop);
  }
}
