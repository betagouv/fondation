import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { DateOnly } from '../../utils/date-only';
import { Clock } from '../framework/clock';
import { Pagination } from '../framework/pagination';
import type { Sortable } from '../framework/sorting';
import type { CourtOfCassationPosition } from '../shared/court-of-cassation-position.enum';

import type { SentApplication } from './domain/application';
import {
  CallForApplications,
  type CallForApplicationsStatus,
  type CallForApplicationsType,
  type ProfiledPosition,
} from './domain/call-for-applications';
import type { CallForApplicationsSignatory } from './domain/call-for-applications-document';
import type { CallForApplicationsPeriod } from './domain/call-for-applications-period';
import type { Recipient } from './domain/call-for-applications-recipients';
import type { CallForApplicationsSortableColumn } from './domain/call-for-applications-sorting';
import { ApplicationRepository } from './infrastructure/application.repository';
import { CallForApplicationsDocumentRepository } from './infrastructure/call-for-applications-document.repository';
import type { CreatedCallForApplicationsDto } from './infrastructure/call-for-applications.dto';
import { CallForApplicationsRepository } from './infrastructure/call-for-applications.repository';
import { CallForApplicationsDocumentHtmlFinder } from './infrastructure/finders/call-for-applications-document-html.finder';
import { CallForCandidatesFinder } from './infrastructure/finders/call-for-candidates.finder';
import { KnownCourtFinder } from './infrastructure/finders/known-court.finder';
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
import {
  ListApplicationsQuery,
  ListedApplicationsDto,
} from './infrastructure/queries/list-applications.query';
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
import { ValidateCallForApplicationsDocumentUseCase } from './infrastructure/use-cases/validate-call-for-applications-document.use-case';

@Injectable()
export class CallsForApplicationsService {
  constructor(
    private readonly applications: ApplicationRepository,
    private readonly calls: CallForApplicationsRepository,
    private readonly callsForCandidates: CallForCandidatesFinder,
    private readonly clock: Clock,
    private readonly documents: CallForApplicationsDocumentRepository,
    private readonly findCallForApplicationsDocumentQuery: FindCallForApplicationsDocumentQuery,
    private readonly findCallForApplicationsFormQuery: FindCallForApplicationsFormQuery,
    private readonly findCallForApplicationsQuery: FindCallForApplicationsQuery,
    private readonly html: CallForApplicationsDocumentHtmlFinder,
    private readonly listApplicationsQuery: ListApplicationsQuery,
    private readonly listCallForApplicationsPostsQuery: ListCallForApplicationsPostsQuery,
    private readonly listCallsForApplicationsQuery: ListCallsForApplicationsQuery,
    private readonly listPublishedCallsForApplicationsQuery: ListPublishedCallsForApplicationsQuery,
    private readonly knownCourts: KnownCourtFinder,
    private readonly validateCallForApplicationsDocumentUseCase: ValidateCallForApplicationsDocumentUseCase,
  ) {}

  @Transactional()
  async createCallForApplications(command: {
    authorId: string;
    comment: string | null;
    deadline: DateOnly | null;
    guidelinesAdaptations: readonly string[];
    guidelinesAdaptedPositions: readonly CourtOfCassationPosition[];
    profiledPositions: readonly ProfiledPosition[];
    publishedOn: DateOnly | null;
    targetCourts: readonly string[];
    targetPositions: readonly CourtOfCassationPosition[];
    type: CallForApplicationsType;
  }): Promise<CreatedCallForApplicationsDto> {
    const call = CallForApplications.create({
      ...command,
      createdOn: DateOnly.fromInstantInParis(this.clock.now()),
      knownCourts: await this.knownCourts.among(command.targetCourts),
    });
    await this.calls.persist(call);

    return { id: call.id };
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

  findCallForApplicationsForm(): Promise<FoundCallForApplicationsFormDto> {
    return this.findCallForApplicationsFormQuery.handle();
  }

  @Transactional()
  async generateCallForApplicationsDocument(command: {
    actor: { id: string; isAdmin: boolean };
    callId: string;
    date: DateOnly;
    deadline: DateOnly | null;
    precisions: readonly ProfiledPosition[];
    publishedOn: DateOnly | null;
    signatory: CallForApplicationsSignatory | null;
  }): Promise<void> {
    const { actor, callId, ...metadata } = command;
    const document = await this.documents.find({ callId });
    document.generate({
      ...metadata,
      actor: await this.documents.actorOf(actor),
      today: DateOnly.fromInstantInParis(this.clock.now()),
    });
    await this.documents.persist(document);
  }

  listApplications(query: {
    callId: string;
    pagination: Pagination;
    postId: string;
  }): Promise<ListedApplicationsDto> {
    return this.listApplicationsQuery.handle(query);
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

  /** whether the application was stored or ignored, for the request event */
  @Transactional()
  async sendApplication(sent: SentApplication): Promise<'IGNORED' | 'STORED'> {
    // before reading the application: of two sendings close together, the second one reads what the first stored
    await this.calls.lock({ id: sent.callId });
    const application = await this.applications.find(sent);
    application.receive(sent, {
      ...(await this.callsForCandidates.find(sent)),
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
    guidelinesAdaptedPositions: readonly CourtOfCassationPosition[];
    profiledPositions: readonly ProfiledPosition[];
    id: string;
    publishedOn: DateOnly | null;
    targetCourts: readonly string[];
    targetPositions: readonly CourtOfCassationPosition[];
    type: CallForApplicationsType;
  }): Promise<void> {
    const { id, ...update } = command;
    const call = await this.calls.find({ id });
    call.update({ ...update, knownCourts: await this.knownCourts.among(command.targetCourts) });
    await this.calls.persist(call);
  }

  @Transactional()
  async updateCallForApplicationsDocument(command: {
    actor: { id: string; isAdmin: boolean };
    callId: string;
    date: DateOnly;
    deadline: DateOnly | null;
    precisions: readonly ProfiledPosition[];
    publishedOn: DateOnly | null;
    signatory: CallForApplicationsSignatory | null;
  }): Promise<void> {
    const { actor, callId, ...update } = command;
    const document = await this.documents.find({ callId });
    document.update({ ...update, actor: await this.documents.actorOf(actor) });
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

  validateCallForApplicationsDocument(command: {
    actor: { id: string; isAdmin: boolean };
    callId: string;
  }): Promise<void> {
    return this.validateCallForApplicationsDocumentUseCase.handle(command);
  }
}
