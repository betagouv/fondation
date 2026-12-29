import { Transactional } from '@nestjs-cls/transactional';
import { ForbiddenException, Injectable } from '@nestjs/common';

import { Pagination } from '../../framework/pagination';
import { FormationEnum } from '../../shared/formation.enum';
import { UserStatus } from '../../shared/user-status.enum';
import { canListDeactivatedMembres } from '../domain/membre-list.policy';

import { ExcludedJuridictionsFinder, ExcludingMembre } from './finders/excluded-juridictions.finder';
import { ExcludedMagistratsFinder } from './finders/excluded-magistrats.finder';
import { MembreRepository } from './membre-repository';
import { MembreFormation } from './membre.utils';
import { DetailedMembreDto, DetailsMembreQuery } from './queries/details-membre.query';
import {
  InternalFindMembresByFormationQuery,
  InternalMembreListDto,
} from './queries/internal-find-membres-by-formation.query';
import { InternalFindMembresByFullNameQuery } from './queries/internal-find-membres-by-full-name.query';
import { InternalFindMembresQuery } from './queries/internal-find-membres.query';
import { InternalGetMembreQuery, InternalMembreDto } from './queries/internal-get-membre.query';
import { ListMembresQuery, PaginatedMembreListItemDto } from './queries/list-membres.query';

@Injectable()
export class MembresService {
  constructor(
    private readonly membreRepository: MembreRepository,
    private readonly listMembresQuery: ListMembresQuery,
    private readonly detailsMembreQuery: DetailsMembreQuery,
    private readonly internalFindMembresQuery: InternalFindMembresQuery,
    private readonly internalFindMembresByFullName: InternalFindMembresByFullNameQuery,
    private readonly internalGetMembreQuery: InternalGetMembreQuery,
    private readonly internalFindMembresByFormationQuery: InternalFindMembresByFormationQuery,
    private readonly excludedJuridictionsFinder: ExcludedJuridictionsFinder,
    private readonly excludedMagistratsFinder: ExcludedMagistratsFinder,
  ) {}

  listMembres(query: {
    pagination: Pagination;
    formations: MembreFormation[] | undefined;
    search: string | undefined;
    sortBy: 'firstName' | 'lastName' | undefined;
    sortDirection: 'asc' | 'desc' | undefined;
    statuses: readonly UserStatus[];
    user: { isAdmin: boolean };
  }): Promise<PaginatedMembreListItemDto> {
    if (query.statuses.includes('DEACTIVATED') && !canListDeactivatedMembres(query.user)) {
      throw new ForbiddenException();
    }

    return this.listMembresQuery.handle(query);
  }

  detailsMembre(query: { userId: string }): Promise<DetailedMembreDto> {
    return this.detailsMembreQuery.handle(query);
  }

  @Transactional()
  async excludeJuridictions(command: { userId: string; juridictionIds: readonly string[] }) {
    const membre = await this.membreRepository.findWithJuridictions(command);
    membre.excludeJuridictions(command.juridictionIds);
    await this.membreRepository.persist(membre);
  }

  @Transactional()
  async excludeMagistrats(command: { magistratIds: readonly string[]; userId: string }): Promise<void> {
    const membre = await this.membreRepository.find(command.userId);
    membre.excludeMagistrats({
      knownMagistratIds: await this.membreRepository.findKnownMagistratIds(command.magistratIds),
      magistratIds: command.magistratIds,
    });
    await this.membreRepository.persist(membre);
  }

  @Transactional()
  async updateTitre(command: { titre: string | null; userId: string }): Promise<void> {
    const membre = await this.membreRepository.find(command.userId);
    membre.updateTitre(command.titre);
    await this.membreRepository.persist(membre);
  }

  /** @internal */
  findMembres(query: {
    ids: readonly string[] | undefined;
    formation: FormationEnum | undefined;
  }): Promise<string[]> {
    return this.internalFindMembresQuery.handle(query);
  }

  /** @internal */
  findMembresByFullName(query: {
    formation: FormationEnum | undefined;
    fullNames: readonly string[];
  }): Promise<{ fullName: string; id: string; firstName: string; lastName: string; status: UserStatus }[]> {
    return this.internalFindMembresByFullName.handle(query);
  }

  /** @internal */
  internalFindExcludedJuridictions(query: {
    membreIds: readonly string[];
  }): Promise<Map<string, Set<string>>> {
    return this.excludedJuridictionsFinder.find(query);
  }

  /** @internal the membres who excluded each magistrat */
  internalFindExcludedMagistrats(query: {
    magistratIds: ReadonlySet<string>;
  }): Promise<Map<string, Set<string>>> {
    return this.excludedMagistratsFinder.find(query);
  }

  /** @internal */
  internalFindExcludingMembres(query: {
    formations: readonly MembreFormation[];
    juridictionIds: readonly string[];
  }): Promise<Map<string, ExcludingMembre[]>> {
    return this.excludedJuridictionsFinder.findExcludingMembres(query);
  }

  /** @internal */
  internalGetMembre(query: { id: string }): Promise<InternalMembreDto> {
    return this.internalGetMembreQuery.handle(query);
  }

  /** @internal */
  internalFindMembresByFormation(query: {
    formation: FormationEnum;
    includeIds?: readonly string[];
  }): Promise<InternalMembreListDto[]> {
    return this.internalFindMembresByFormationQuery.handle(query);
  }
}
