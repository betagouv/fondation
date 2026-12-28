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
import type { CourDeCassationPosition } from '../shared/cour-de-cassation-position.enum';

import {
  AppelACandidatures,
  type AppelACandidaturesStatus,
  type AppelACandidaturesType,
  type PositionPrecision,
  type TargetJuridictionType,
} from './domain/appel-a-candidatures';
import type { AppelACandidaturesAttachmentType } from './domain/appel-a-candidatures-attachments';
import type { AppelACandidaturesSignatory } from './domain/appel-a-candidatures-document';
import type { AppelACandidaturesPeriod } from './domain/appel-a-candidatures-period';
import type { Recipient } from './domain/appel-a-candidatures-recipients';
import type { AppelACandidaturesSortableColumn } from './domain/appel-a-candidatures-sorting';
import type { SentApplication } from './domain/application';
import { APPLICATION_ATTACHMENT_MAX_BYTES, FileTooLarge, formatOf } from './domain/application-attachment';
import type { ApplicationState } from './domain/listed-application';
import type { RequestedTargetPosition } from './domain/target-position';
import type { CourDeCassationVivier } from './domain/vivier';
import { AppelACandidaturesAttachmentsRepository } from './infrastructure/appel-a-candidatures-attachments.repository';
import { AppelACandidaturesDocumentRepository } from './infrastructure/appel-a-candidatures-document.repository';
import type { CreatedAppelACandidaturesDto } from './infrastructure/appel-a-candidatures.dto';
import { AppelACandidaturesRepository } from './infrastructure/appel-a-candidatures.repository';
import { ApplicationAttachmentRepository } from './infrastructure/application-attachment.repository';
import { ApplicationRepository } from './infrastructure/application.repository';
import { checkedContent } from './infrastructure/attachment-content';
import { AppelACandidaturesDocumentHtmlFinder } from './infrastructure/finders/appel-a-candidatures-document-html.finder';
import { AppelForCandidatesFinder } from './infrastructure/finders/appel-for-candidates.finder';
import { JuridictionApplicationsFinder } from './infrastructure/finders/juridiction-applications.finder';
import { KnownJuridictionFinder } from './infrastructure/finders/known-juridiction.finder';
import { LoggedAppelsFinder } from './infrastructure/finders/logged-appels.finder';
import type { VivierPost, VivierQuery } from './infrastructure/finders/vivier.finder';
import { ProfiledPosts } from './infrastructure/profiled-posts';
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
import { FindApplicationAttachmentQuery } from './infrastructure/queries/find-application-attachment.query';
import { FindApplicationQuery, FoundApplicationDto } from './infrastructure/queries/find-application.query';
import { FindPublishedAppelACandidaturesDocumentQuery } from './infrastructure/queries/find-published-appel-a-candidatures-document.query';
import {
  ListAppelACandidaturesAttachmentsQuery,
  ListedAppelACandidaturesAttachmentsDto,
} from './infrastructure/queries/list-appel-a-candidatures-attachments.query';
import {
  ListAppelACandidaturesPostsQuery,
  ListedAppelACandidaturesPostsDto,
} from './infrastructure/queries/list-appel-a-candidatures-posts.query';
import {
  ListAppelsACandidaturesQuery,
  ListedAppelsACandidaturesDto,
} from './infrastructure/queries/list-appels-a-candidatures.query';
import { ListApplicationsAsExcelQuery } from './infrastructure/queries/list-applications-as-excel.query';
import {
  ListApplicationsQuery,
  ListedApplicationsDto,
} from './infrastructure/queries/list-applications.query';
import {
  ListPublishedAppelsACandidaturesQuery,
  ListedPublishedCallsForApplicationsDto,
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
    private readonly applications: ApplicationRepository,
    private readonly attachments: ApplicationAttachmentRepository,
    private readonly appelAttachments: AppelACandidaturesAttachmentsRepository,
    private readonly appels: AppelACandidaturesRepository,
    private readonly appelsForCandidates: AppelForCandidatesFinder,
    private readonly clock: Clock,
    private readonly juridictionApplications: JuridictionApplicationsFinder,
    private readonly documents: AppelACandidaturesDocumentRepository,
    private readonly files: Files,
    private readonly findApplicationAttachmentQuery: FindApplicationAttachmentQuery,
    private readonly findApplicationQuery: FindApplicationQuery,
    private readonly findAppelACandidaturesDocumentQuery: FindAppelACandidaturesDocumentQuery,
    private readonly findAppelACandidaturesFormQuery: FindAppelACandidaturesFormQuery,
    private readonly findAppelACandidaturesQuery: FindAppelACandidaturesQuery,
    private readonly findPublishedAppelACandidaturesDocumentQuery: FindPublishedAppelACandidaturesDocumentQuery,
    private readonly html: AppelACandidaturesDocumentHtmlFinder,
    private readonly listApplicationsAsExcelQuery: ListApplicationsAsExcelQuery,
    private readonly listApplicationsQuery: ListApplicationsQuery,
    private readonly listAppelACandidaturesAttachmentsQuery: ListAppelACandidaturesAttachmentsQuery,
    private readonly listAppelACandidaturesPostsQuery: ListAppelACandidaturesPostsQuery,
    private readonly listAppelsACandidaturesQuery: ListAppelsACandidaturesQuery,
    private readonly listPublishedAppelsACandidaturesQuery: ListPublishedAppelsACandidaturesQuery,
    private readonly listVivierAsExcelQuery: ListVivierAsExcelQuery,
    private readonly listVivierQuery: ListVivierQuery,
    private readonly loggedAppels: LoggedAppelsFinder,
    private readonly knownJuridictions: KnownJuridictionFinder,
    private readonly objects: Objects,
    private readonly openAppelACandidaturesAttachmentQuery: OpenAppelACandidaturesAttachmentQuery,
    private readonly profiledPosts: ProfiledPosts,
    private readonly validateAppelACandidaturesDocumentUseCase: ValidateAppelACandidaturesDocumentUseCase,
  ) {}

  /** @internal the label of each appel the action log names, by its id */
  internalFindAppelLabels(query: {
    appelIds: readonly string[];
  }): Promise<Map<string, { deleted: boolean; label: string }>> {
    return this.loggedAppels.labels(query);
  }

  /** @internal the applications of the vivier of each juridiction of a page of the veille des postes, by its code */
  internalCountJuridictionApplications(query: {
    juridictionIds: readonly string[];
    on: DateOnly;
  }): Promise<Map<string, number>> {
    return this.juridictionApplications.countsByJuridiction(query);
  }

  /** @internal the viviers the veille des postes counts for each position of the Cour de cassation */
  internalCourDeCassationViviers(query: {
    on: DateOnly;
  }): Promise<Map<CourDeCassationPosition, CourDeCassationVivier[]>> {
    return this.juridictionApplications.courDeCassationViviers(query);
  }

  /** @internal the vivier the veille des postes shows for the head of a juridiction or a position of the Cour de cassation */
  internalListVivier(
    query: VivierQuery & { pagination: Pagination; post: VivierPost },
  ): Promise<ListedVivierDto> {
    return this.listVivierQuery.handle(query);
  }

  /** @internal the same vivier as a file (whole or under the filters of its table) */
  internalListVivierAsExcel(query: VivierQuery & { post: VivierPost }): Promise<StreamableFile> {
    return this.listVivierAsExcelQuery.handle(query);
  }

  @Transactional()
  async createAppelACandidatures(command: {
    authorId: string;
    comment: string | null;
    deadline: DateOnly | null;
    guidelinesAdaptations: readonly string[];
    publishedOn: DateOnly | null;
    targetJuridictions: readonly string[];
    targetJuridictionTypes: readonly TargetJuridictionType[];
    targetPositions: readonly RequestedTargetPosition[];
    type: AppelACandidaturesType;
  }): Promise<CreatedAppelACandidaturesDto> {
    const appel = AppelACandidatures.create({
      ...command,
      createdOn: DateOnly.fromInstantInParis(this.clock.now()),
      knownJuridictions: await this.knownJuridictions.among(command.targetJuridictions),
      knownProfiledPosts: await this.profiledPosts.offered(),
    });
    await this.appels.persist(appel);

    return { id: appel.id };
  }

  @Transactional()
  withdrawProfiledPost(command: { authorId: string; id: string }): Promise<void> {
    return this.profiledPosts.withdraw(command);
  }

  @Transactional()
  restoreProfiledPost(command: { id: string }): Promise<void> {
    return this.profiledPosts.restore(command);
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

  findApplication(query: { appelId: string; applicationId: string }): Promise<FoundApplicationDto> {
    return this.findApplicationQuery.handle(query);
  }

  /** streamed outside any transaction: up to 100 MiB */
  findApplicationAttachment(query: { appelId: string; applicationId: string }): Promise<StreamableFile> {
    return this.findApplicationAttachmentQuery.handle(query);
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
    precisions: readonly PositionPrecision[];
    publishedOn: DateOnly | null;
    signatory: AppelACandidaturesSignatory | null;
  }): Promise<void> {
    const { actor, appelId, ...metadata } = command;
    const document = await this.documents.find({ appelId });
    document.generate({
      ...metadata,
      actor: await this.documents.actorOf(actor),
      knownProfiledPosts: await this.profiledPosts.offered(),
      today: DateOnly.fromInstantInParis(this.clock.now()),
    });
    await this.documents.persist(document);
  }

  listApplications(query: {
    appelId: string;
    pagination: Pagination;
    postId: string;
    status: ApplicationState | undefined;
  }): Promise<ListedApplicationsDto> {
    return this.listApplicationsQuery.handle(query);
  }

  listApplicationsAsExcel(query: { appelId: string }): Promise<StreamableFile> {
    return this.listApplicationsAsExcelQuery.handle(query);
  }

  listAppelACandidaturesPosts(query: { appelId: string }): Promise<ListedAppelACandidaturesPostsDto> {
    return this.listAppelACandidaturesPostsQuery.handle(query);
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

  listPublishedAppelsACandidatures(): Promise<ListedPublishedCallsForApplicationsDto> {
    return this.listPublishedAppelsACandidaturesQuery.handle();
  }

  /**
   * Streams the attachment to the storage outside any transaction, then records it: of two sendings of the same
   * attachment at the same time, the one recorded second deletes its own copy. Whether it was stored or ignored is for
   * the request event
   */
  async receiveAttachment(sent: {
    content: Readable;
    contentLength: number | undefined;
    contentType: string | undefined;
    id: string;
  }): Promise<'IGNORED' | 'STORED'> {
    const format = formatOf(sent.contentType);
    if (sent.contentLength !== undefined && sent.contentLength > APPLICATION_ATTACHMENT_MAX_BYTES) {
      throw new FileTooLarge();
    }
    // the site sends the same file again when it missed the answer: never read nor compared
    if (await this.attachments.isReceived(sent)) return 'IGNORED';

    const fileId = makeId('FileId');
    const file = { id: fileId, path: ['applications', 'attachments', `${fileId}.${format}`] };
    const checked = checkedContent(format, APPLICATION_ATTACHMENT_MAX_BYTES);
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
        // one part of 5 MiB in memory at a time, rather than 4: twenty sendings at once hold about 100 MiB, not 400
        // (slower: the next part waits for the previous one)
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

  /** whether the application was stored or ignored, for the request event */
  @Transactional()
  async sendApplication(sent: SentApplication): Promise<'IGNORED' | 'STORED'> {
    // before reading the application: of two sendings close together, the second one reads what the first stored
    await this.appels.lock({ id: sent.appelId });
    const application = await this.applications.find(sent);
    application.receive(sent, {
      ...(await this.appelsForCandidates.find(sent)),
      attachmentReceived: sent.attachment !== null && (await this.attachments.isReceived(sent.attachment)),
      today: DateOnly.fromInstantInParis(this.clock.now()),
    });
    await this.applications.persist(application);

    return application.messages.length > 0 ? 'STORED' : 'IGNORED';
  }

  @Transactional()
  async updateAppelACandidatures(command: {
    actor: { id: string; isAdmin: boolean };
    comment: string | null;
    deadline: DateOnly | null;
    guidelinesAdaptations: readonly string[];
    id: string;
    publishedOn: DateOnly | null;
    targetJuridictions: readonly string[];
    targetJuridictionTypes: readonly TargetJuridictionType[];
    targetPositions: readonly RequestedTargetPosition[];
    type: AppelACandidaturesType;
  }): Promise<void> {
    const { id, ...update } = command;
    const appel = await this.appels.find({ id });
    appel.update({
      ...update,
      knownJuridictions: await this.knownJuridictions.among(command.targetJuridictions),
      knownProfiledPosts: await this.profiledPosts.offered(),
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
    precisions: readonly PositionPrecision[];
    publishedOn: DateOnly | null;
    signatory: AppelACandidaturesSignatory | null;
  }): Promise<void> {
    const { actor, appelId, ...update } = command;
    const document = await this.documents.find({ appelId });
    document.update({
      ...update,
      actor: await this.documents.actorOf(actor),
      knownProfiledPosts: await this.profiledPosts.offered(),
      today: DateOnly.fromInstantInParis(this.clock.now()),
    });
    await this.documents.persist(document);
  }

  @Transactional()
  async changeAppelACandidaturesDocumentRecipients(command: {
    actor: { id: string; isAdmin: boolean };
    appelId: string;
    recipients: readonly Recipient[];
  }): Promise<void> {
    const document = await this.documents.find(command);
    document.changeRecipients({
      actor: await this.documents.actorOf(command.actor),
      recipients: command.recipients,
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

  // The object first, then its row, outside any transaction since none recorded it: when the storage fails, the row
  // stays with it, and the nightly cleanup of the unused files deletes both
  private async deleteUnrecorded(file: { id: string; path: readonly string[] }): Promise<void> {
    await this.files.deleteNow([file]).catch(noop);
  }
}
