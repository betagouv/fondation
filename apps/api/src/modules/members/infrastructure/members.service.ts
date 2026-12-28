import { Transactional } from '@nestjs-cls/transactional';
import { ForbiddenException, Injectable } from '@nestjs/common';

import { Pagination } from '../../framework/pagination';
import { FormationEnum } from '../../shared/formation.enum';
import { UserStatus } from '../../shared/user-status.enum';
import { canListDeactivatedMembers } from '../domain/member-list.policy';

import { ExcludedJuridictionsFinder, ExcludingMember } from './finders/excluded-juridictions.finder';
import { ExcludedMagistratsFinder } from './finders/excluded-magistrats.finder';
import { MemberRepository } from './member-repository';
import { MemberFormation } from './member.utils';
import { DetailedMemberDto, DetailsMemberQuery } from './queries/details-member.query';
import {
  InternalFindMembersByFormationQuery,
  InternalMemberListDto,
} from './queries/internal-find-members-by-formation.query';
import { InternalFindMembersByFullNameQuery } from './queries/internal-find-members-by-full-name.query';
import { InternalFindMembersQuery } from './queries/internal-find-members.query';
import { InternalGetMemberQuery, InternalMemberDto } from './queries/internal-get-member.query';
import { ListMembersQuery, PaginatedMemberListItemDto } from './queries/list-members.query';

@Injectable()
export class MembersService {
  constructor(
    private readonly memberRepository: MemberRepository,
    private readonly listMembersQuery: ListMembersQuery,
    private readonly detailsMemberQuery: DetailsMemberQuery,
    private readonly internalFindMembersQuery: InternalFindMembersQuery,
    private readonly internalFindMembersByFullName: InternalFindMembersByFullNameQuery,
    private readonly internalGetMemberQuery: InternalGetMemberQuery,
    private readonly internalFindMembersByFormationQuery: InternalFindMembersByFormationQuery,
    private readonly excludedJuridictionsFinder: ExcludedJuridictionsFinder,
    private readonly excludedMagistratsFinder: ExcludedMagistratsFinder,
  ) {}

  listMembers(query: {
    pagination: Pagination;
    formations: MemberFormation[] | undefined;
    search: string | undefined;
    sortBy: 'firstName' | 'lastName' | undefined;
    sortDirection: 'asc' | 'desc' | undefined;
    statuses: readonly UserStatus[];
    user: { isAdmin: boolean };
  }): Promise<PaginatedMemberListItemDto> {
    if (query.statuses.includes('DEACTIVATED') && !canListDeactivatedMembers(query.user)) {
      throw new ForbiddenException();
    }

    return this.listMembersQuery.handle(query);
  }

  detailsMember(query: { userId: string }): Promise<DetailedMemberDto> {
    return this.detailsMemberQuery.handle(query);
  }

  @Transactional()
  async excludeJuridictions(command: { userId: string; juridictionIds: readonly string[] }) {
    const member = await this.memberRepository.findWithJuridictions(command);
    member.excludeJuridictions(command.juridictionIds);
    await this.memberRepository.persist(member);
  }

  @Transactional()
  async excludeMagistrats(command: { magistratIds: readonly string[]; userId: string }): Promise<void> {
    const member = await this.memberRepository.find(command.userId);
    member.excludeMagistrats({
      knownMagistratIds: await this.memberRepository.findKnownMagistratIds(command.magistratIds),
      magistratIds: command.magistratIds,
    });
    await this.memberRepository.persist(member);
  }

  @Transactional()
  async updateTitre(command: { titre: string | null; userId: string }): Promise<void> {
    const member = await this.memberRepository.find(command.userId);
    member.updateTitre(command.titre);
    await this.memberRepository.persist(member);
  }

  /** @internal */
  findMembers(query: {
    ids: readonly string[] | undefined;
    formation: FormationEnum | undefined;
  }): Promise<string[]> {
    return this.internalFindMembersQuery.handle(query);
  }

  /** @internal */
  findMembersByFullName(query: {
    formation: FormationEnum | undefined;
    fullNames: readonly string[];
  }): Promise<{ fullName: string; id: string; firstName: string; lastName: string; status: UserStatus }[]> {
    return this.internalFindMembersByFullName.handle(query);
  }

  /** @internal */
  internalFindExcludedJuridictions(query: {
    memberIds: readonly string[];
  }): Promise<Map<string, Set<string>>> {
    return this.excludedJuridictionsFinder.find(query);
  }

  /** @internal the members who excluded each magistrat */
  internalFindExcludedMagistrats(query: {
    magistratIds: ReadonlySet<string>;
  }): Promise<Map<string, Set<string>>> {
    return this.excludedMagistratsFinder.find(query);
  }

  /** @internal */
  internalFindExcludingMembers(query: {
    formations: readonly MemberFormation[];
    juridictionIds: readonly string[];
  }): Promise<Map<string, ExcludingMember[]>> {
    return this.excludedJuridictionsFinder.findExcludingMembers(query);
  }

  /** @internal */
  internalGetMember(query: { id: string }): Promise<InternalMemberDto> {
    return this.internalGetMemberQuery.handle(query);
  }

  /** @internal */
  internalFindMembersByFormation(query: {
    formation: FormationEnum;
    includeIds?: readonly string[];
  }): Promise<InternalMemberListDto[]> {
    return this.internalFindMembersByFormationQuery.handle(query);
  }
}
