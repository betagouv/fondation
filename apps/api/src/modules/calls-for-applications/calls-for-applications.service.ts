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

import type { SentApplication } from './domain/application';
import { APPLICATION_ATTACHMENT_MAX_BYTES, FileTooLarge, formatOf } from './domain/application-attachment';
import {
  CallForApplications,
  type CallForApplicationsStatus,
  type CallForApplicationsType,
  type PositionPrecision,
  type TargetJuridictionType,
} from './domain/call-for-applications';
import type { CallForApplicationsAttachmentType } from './domain/call-for-applications-attachments';
import type { CallForApplicationsSignatory } from './domain/call-for-applications-document';
import type { CallForApplicationsPeriod } from './domain/call-for-applications-period';
import type { Recipient } from './domain/call-for-applications-recipients';
import type { CallForApplicationsSortableColumn } from './domain/call-for-applications-sorting';
import type { ApplicationState } from './domain/listed-application';
import type { RequestedTargetPosition } from './domain/target-position';
import type { CourDeCassationVivier } from './domain/vivier';
import { ApplicationAttachmentRepository } from './infrastructure/application-attachment.repository';
import { ApplicationRepository } from './infrastructure/application.repository';
import { checkedContent } from './infrastructure/attachment-content';
import { CallForApplicationsAttachmentsRepository } from './infrastructure/call-for-applications-attachments.repository';
import { CallForApplicationsDocumentRepository } from './infrastructure/call-for-applications-document.repository';
import type { CreatedCallForApplicationsDto } from './infrastructure/call-for-applications.dto';
import { CallForApplicationsRepository } from './infrastructure/call-for-applications.repository';
import { CallForApplicationsDocumentHtmlFinder } from './infrastructure/finders/call-for-applications-document-html.finder';
import { CallForCandidatesFinder } from './infrastructure/finders/call-for-candidates.finder';
import { JuridictionApplicationsFinder } from './infrastructure/finders/juridiction-applications.finder';
import { KnownJuridictionFinder } from './infrastructure/finders/known-juridiction.finder';
import { LoggedCallsFinder } from './infrastructure/finders/logged-calls.finder';
import type { VivierPost, VivierQuery } from './infrastructure/finders/vivier.finder';
import { ProfiledPosts } from './infrastructure/profiled-posts';
import { FindApplicationAttachmentQuery } from './infrastructure/queries/find-application-attachment.query';
import { FindApplicationQuery, FoundApplicationDto } from './infrastructure/queries/find-application.query';
import {
  FindCallForApplicationsDocumentQuery,
  FoundCallForApplicationsDocumentDto,
} from './infrastructure/queries/find-call-for-applications-document.query';
import {
  FindCallForApplicationsFormQuery,
  FoundCallForApplicationsFormDto,
} from './infrastructure/queries/find-call-for-applications-form.query';
import {
  FindCallForApplicationsQuery,
  FoundCallForApplicationsDto,
} from './infrastructure/queries/find-call-for-applications.query';
import { FindPublishedCallForApplicationsDocumentQuery } from './infrastructure/queries/find-published-call-for-applications-document.query';
import { ListApplicationsAsExcelQuery } from './infrastructure/queries/list-applications-as-excel.query';
import {
  ListApplicationsQuery,
  ListedApplicationsDto,
} from './infrastructure/queries/list-applications.query';
import {
  ListCallForApplicationsAttachmentsQuery,
  ListedCallForApplicationsAttachmentsDto,
} from './infrastructure/queries/list-call-for-applications-attachments.query';
import {
  ListCallForApplicationsPostsQuery,
  ListedCallForApplicationsPostsDto,
} from './infrastructure/queries/list-call-for-applications-posts.query';
import {
  ListCallsForApplicationsQuery,
  ListedCallsForApplicationsDto,
} from './infrastructure/queries/list-calls-for-applications.query';
import {
  ListPublishedCallsForApplicationsQuery,
  ListedPublishedCallsForApplicationsDto,
} from './infrastructure/queries/list-published-calls-for-applications.query';
import { ListVivierAsExcelQuery } from './infrastructure/queries/list-vivier-as-excel.query';
import { ListedVivierDto, ListVivierQuery } from './infrastructure/queries/list-vivier.query';
import {
  OpenCallForApplicationsAttachmentQuery,
  OpenedCallForApplicationsAttachmentDto,
} from './infrastructure/queries/open-call-for-applications-attachment.query';
import { ValidateCallForApplicationsDocumentUseCase } from './infrastructure/use-cases/validate-call-for-applications-document.use-case';

@Injectable()
export class CallsForApplicationsService {
  constructor(
    private readonly applications: ApplicationRepository,
    private readonly attachments: ApplicationAttachmentRepository,
    private readonly callAttachments: CallForApplicationsAttachmentsRepository,
    private readonly calls: CallForApplicationsRepository,
    private readonly callsForCandidates: CallForCandidatesFinder,
    private readonly clock: Clock,
    private readonly juridictionApplications: JuridictionApplicationsFinder,
    private readonly documents: CallForApplicationsDocumentRepository,
    private readonly files: Files,
    private readonly findApplicationAttachmentQuery: FindApplicationAttachmentQuery,
    private readonly findApplicationQuery: FindApplicationQuery,
    private readonly findCallForApplicationsDocumentQuery: FindCallForApplicationsDocumentQuery,
    private readonly findCallForApplicationsFormQuery: FindCallForApplicationsFormQuery,
    private readonly findCallForApplicationsQuery: FindCallForApplicationsQuery,
    private readonly findPublishedCallForApplicationsDocumentQuery: FindPublishedCallForApplicationsDocumentQuery,
    private readonly html: CallForApplicationsDocumentHtmlFinder,
    private readonly listApplicationsAsExcelQuery: ListApplicationsAsExcelQuery,
    private readonly listApplicationsQuery: ListApplicationsQuery,
    private readonly listCallForApplicationsAttachmentsQuery: ListCallForApplicationsAttachmentsQuery,
    private readonly listCallForApplicationsPostsQuery: ListCallForApplicationsPostsQuery,
    private readonly listCallsForApplicationsQuery: ListCallsForApplicationsQuery,
    private readonly listPublishedCallsForApplicationsQuery: ListPublishedCallsForApplicationsQuery,
    private readonly listVivierAsExcelQuery: ListVivierAsExcelQuery,
    private readonly listVivierQuery: ListVivierQuery,
    private readonly loggedCalls: LoggedCallsFinder,
    private readonly knownJuridictions: KnownJuridictionFinder,
    private readonly objects: Objects,
    private readonly openCallForApplicationsAttachmentQuery: OpenCallForApplicationsAttachmentQuery,
    private readonly profiledPosts: ProfiledPosts,
    private readonly validateCallForApplicationsDocumentUseCase: ValidateCallForApplicationsDocumentUseCase,
  ) {}

  /** @internal the label of each call the action log names, by its id */
  internalFindCallLabels(query: {
    callIds: readonly string[];
  }): Promise<Map<string, { deleted: boolean; label: string }>> {
    return this.loggedCalls.labels(query);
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
  async createCallForApplications(command: {
    authorId: string;
    comment: string | null;
    deadline: DateOnly | null;
    guidelinesAdaptations: readonly string[];
    publishedOn: DateOnly | null;
    targetJuridictions: readonly string[];
    targetJuridictionTypes: readonly TargetJuridictionType[];
    targetPositions: readonly RequestedTargetPosition[];
    type: CallForApplicationsType;
  }): Promise<CreatedCallForApplicationsDto> {
    const call = CallForApplications.create({
      ...command,
      createdOn: DateOnly.fromInstantInParis(this.clock.now()),
      knownJuridictions: await this.knownJuridictions.among(command.targetJuridictions),
      knownProfiledPosts: await this.profiledPosts.offered(),
    });
    await this.calls.persist(call);

    return { id: call.id };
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
  async deleteCallForApplications(command: {
    actor: { id: string; isAdmin: boolean };
    id: string;
  }): Promise<void> {
    const call = await this.calls.find(command);
    call.delete(command.actor);
    await this.calls.persist(call);
  }

  @Transactional()
  async deleteCallForApplicationsDocument(command: {
    actor: { id: string; isAdmin: boolean };
    callId: string;
  }): Promise<void> {
    const document = await this.documents.find(command);
    document.delete(await this.documents.actorOf(command.actor));
    await this.documents.persist(document);
  }

  findApplication(query: { applicationId: string; callId: string }): Promise<FoundApplicationDto> {
    return this.findApplicationQuery.handle(query);
  }

  /** streamed outside any transaction: up to 100 MiB */
  findApplicationAttachment(query: { applicationId: string; callId: string }): Promise<StreamableFile> {
    return this.findApplicationAttachmentQuery.handle(query);
  }

  listCallForApplicationsAttachments(query: {
    actor: { isAdmin: boolean };
    callId: string;
  }): Promise<ListedCallForApplicationsAttachmentsDto> {
    return this.listCallForApplicationsAttachmentsQuery.handle({
      ...query,
      today: DateOnly.fromInstantInParis(this.clock.now()),
    });
  }

  openCallForApplicationsAttachment(query: {
    callId: string;
    fileId: string;
  }): Promise<OpenedCallForApplicationsAttachmentDto> {
    return this.openCallForApplicationsAttachmentQuery.handle(query);
  }

  @Transactional()
  async addCallForApplicationsAttachments(command: {
    actor: { id: string; isAdmin: boolean };
    callId: string;
    files: readonly { id: string; type: string }[];
    replacedFileId: string | null;
    type: CallForApplicationsAttachmentType;
  }): Promise<void> {
    const attachments = await this.callAttachments.find(command);
    attachments.add({
      actor: command.actor,
      files: command.files.map(({ id, type }) => ({ id, mimeType: type })),
      replacedFileId: command.replacedFileId,
      type: command.type,
    });
    await this.callAttachments.persist(attachments);
  }

  @Transactional()
  async removeCallForApplicationsAttachment(command: {
    actor: { id: string; isAdmin: boolean };
    callId: string;
    fileId: string;
    signed: boolean;
  }): Promise<void> {
    const attachments = await this.callAttachments.find(command);
    attachments.remove(command);
    await this.callAttachments.persist(attachments);
  }

  @Transactional()
  async renameCallForApplicationsAttachment(command: {
    actor: { id: string; isAdmin: boolean };
    callId: string;
    fileId: string;
    name: string;
  }): Promise<void> {
    const attachments = await this.callAttachments.find(command);
    attachments.rename(command);
    await this.callAttachments.persist(attachments);
  }

  findCallForApplications(query: {
    actor: { isAdmin: boolean };
    id: string;
  }): Promise<FoundCallForApplicationsDto> {
    return this.findCallForApplicationsQuery.handle(query);
  }

  findCallForApplicationsDocument(query: {
    actor: { id: string; isAdmin: boolean };
    callId: string;
  }): Promise<FoundCallForApplicationsDocumentDto> {
    return this.findCallForApplicationsDocumentQuery.handle(query);
  }

  /** its text sits in the element marked data-editable-content */
  @Transactional()
  async findCallForApplicationsDocumentHtml(query: { callId: string }): Promise<string> {
    return (await this.html.find(query)).html;
  }

  @Transactional()
  findCallForApplicationsForm(): Promise<FoundCallForApplicationsFormDto> {
    return this.findCallForApplicationsFormQuery.handle();
  }

  /** streamed outside any transaction: up to 50 MiB */
  findPublishedCallForApplicationsDocument(query: {
    callId: string;
    documentId: string;
  }): Promise<StreamableFile> {
    return this.findPublishedCallForApplicationsDocumentQuery.handle(query);
  }

  @Transactional()
  async generateCallForApplicationsDocument(command: {
    actor: { id: string; isAdmin: boolean };
    callId: string;
    date: DateOnly;
    deadline: DateOnly | null;
    precisions: readonly PositionPrecision[];
    publishedOn: DateOnly | null;
    signatory: CallForApplicationsSignatory | null;
  }): Promise<void> {
    const { actor, callId, ...metadata } = command;
    const document = await this.documents.find({ callId });
    document.generate({
      ...metadata,
      actor: await this.documents.actorOf(actor),
      knownProfiledPosts: await this.profiledPosts.offered(),
      today: DateOnly.fromInstantInParis(this.clock.now()),
    });
    await this.documents.persist(document);
  }

  listApplications(query: {
    callId: string;
    pagination: Pagination;
    postId: string;
    status: ApplicationState | undefined;
  }): Promise<ListedApplicationsDto> {
    return this.listApplicationsQuery.handle(query);
  }

  listApplicationsAsExcel(query: { callId: string }): Promise<StreamableFile> {
    return this.listApplicationsAsExcelQuery.handle(query);
  }

  listCallForApplicationsPosts(query: { callId: string }): Promise<ListedCallForApplicationsPostsDto> {
    return this.listCallForApplicationsPostsQuery.handle(query);
  }

  listCallsForApplications(query: {
    actor: { isAdmin: boolean };
    pagination: Pagination;
    period: CallForApplicationsPeriod;
    sorting: Sortable<CallForApplicationsSortableColumn>;
    statuses: readonly CallForApplicationsStatus[];
    types: readonly CallForApplicationsType[];
    years: readonly number[];
  }): Promise<ListedCallsForApplicationsDto> {
    return this.listCallsForApplicationsQuery.handle(query);
  }

  listPublishedCallsForApplications(): Promise<ListedPublishedCallsForApplicationsDto> {
    return this.listPublishedCallsForApplicationsQuery.handle();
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
    await this.calls.lock({ id: sent.callId });
    const application = await this.applications.find(sent);
    application.receive(sent, {
      ...(await this.callsForCandidates.find(sent)),
      attachmentReceived: sent.attachment !== null && (await this.attachments.isReceived(sent.attachment)),
      today: DateOnly.fromInstantInParis(this.clock.now()),
    });
    await this.applications.persist(application);

    return application.messages.length > 0 ? 'STORED' : 'IGNORED';
  }

  @Transactional()
  async updateCallForApplications(command: {
    actor: { id: string; isAdmin: boolean };
    comment: string | null;
    deadline: DateOnly | null;
    guidelinesAdaptations: readonly string[];
    id: string;
    publishedOn: DateOnly | null;
    targetJuridictions: readonly string[];
    targetJuridictionTypes: readonly TargetJuridictionType[];
    targetPositions: readonly RequestedTargetPosition[];
    type: CallForApplicationsType;
  }): Promise<void> {
    const { id, ...update } = command;
    const call = await this.calls.find({ id });
    call.update({
      ...update,
      knownJuridictions: await this.knownJuridictions.among(command.targetJuridictions),
      knownProfiledPosts: await this.profiledPosts.offered(),
      today: DateOnly.fromInstantInParis(this.clock.now()),
    });
    await this.calls.persist(call);
  }

  @Transactional()
  async updateCallForApplicationsDocument(command: {
    actor: { id: string; isAdmin: boolean };
    callId: string;
    date: DateOnly;
    deadline: DateOnly | null;
    precisions: readonly PositionPrecision[];
    publishedOn: DateOnly | null;
    signatory: CallForApplicationsSignatory | null;
  }): Promise<void> {
    const { actor, callId, ...update } = command;
    const document = await this.documents.find({ callId });
    document.update({
      ...update,
      actor: await this.documents.actorOf(actor),
      knownProfiledPosts: await this.profiledPosts.offered(),
      today: DateOnly.fromInstantInParis(this.clock.now()),
    });
    await this.documents.persist(document);
  }

  @Transactional()
  async changeCallForApplicationsDocumentRecipients(command: {
    actor: { id: string; isAdmin: boolean };
    callId: string;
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
  async updateCallForApplicationsDocumentText(command: {
    actor: { id: string; isAdmin: boolean };
    callId: string;
    html: string | null;
  }): Promise<void> {
    const document = await this.documents.find(command);
    document.editText({ actor: await this.documents.actorOf(command.actor), html: command.html });
    await this.documents.persist(document);
  }

  @Transactional()
  async publishCallForApplications(command: {
    actor: { id: string };
    deadline: DateOnly;
    id: string;
    publishedOn: DateOnly;
  }): Promise<void> {
    const call = await this.calls.find(command);
    call.publish({ ...command, today: DateOnly.fromInstantInParis(this.clock.now()) });
    await this.calls.persist(call);
  }

  validateCallForApplicationsDocument(command: {
    actor: { id: string; isAdmin: boolean };
    callId: string;
  }): Promise<void> {
    return this.validateCallForApplicationsDocumentUseCase.handle(command);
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
