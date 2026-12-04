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
import type { CallForApplicationsPeriod } from './domain/call-for-applications-period';
import type { CallForApplicationsSortableColumn } from './domain/call-for-applications-sorting';
import { ApplicationRepository } from './infrastructure/application.repository';
import type { CreatedCallForApplicationsDto } from './infrastructure/call-for-applications.dto';
import { CallForApplicationsRepository } from './infrastructure/call-for-applications.repository';
import { CallForCandidatesFinder } from './infrastructure/finders/call-for-candidates.finder';
import { KnownCourtFinder } from './infrastructure/finders/known-court.finder';
import {
  FindCallForApplicationsFormQuery,
  FoundCallForApplicationsFormDto,
} from './infrastructure/queries/find-call-for-applications-form.query';
import {
  FindCallForApplicationsQuery,
  FoundCallForApplicationsDto,
} from './infrastructure/queries/find-call-for-applications.query';
import {
  ListCallsForApplicationsQuery,
  ListedCallsForApplicationsDto,
} from './infrastructure/queries/list-calls-for-applications.query';
import {
  ListPublishedCallsForApplicationsQuery,
  ListedPublishedCallsForApplicationsDto,
} from './infrastructure/queries/list-published-calls-for-applications.query';

@Injectable()
export class CallsForApplicationsService {
  constructor(
    private readonly applications: ApplicationRepository,
    private readonly calls: CallForApplicationsRepository,
    private readonly callsForCandidates: CallForCandidatesFinder,
    private readonly clock: Clock,
    private readonly findCallForApplicationsFormQuery: FindCallForApplicationsFormQuery,
    private readonly findCallForApplicationsQuery: FindCallForApplicationsQuery,
    private readonly listCallsForApplicationsQuery: ListCallsForApplicationsQuery,
    private readonly listPublishedCallsForApplicationsQuery: ListPublishedCallsForApplicationsQuery,
    private readonly knownCourts: KnownCourtFinder,
  ) {}

  @Transactional()
  async createCallForApplications(command: {
    authorId: string;
    comment: string | null;
    deadline: DateOnly | null;
    guidelinesAdaptations: readonly string[];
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

  findCallForApplications(query: {
    actor: { isAdmin: boolean };
    id: string;
  }): Promise<FoundCallForApplicationsDto> {
    return this.findCallForApplicationsQuery.handle(query);
  }

  findCallForApplicationsForm(): Promise<FoundCallForApplicationsFormDto> {
    return this.findCallForApplicationsFormQuery.handle();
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
}
