import { Injectable } from '@nestjs/common';

import { Pagination } from '../framework/pagination';
import type { RoleEnum } from '../shared/role.enum';

import {
  ListedMagistratObservationsDto,
  ListMagistratObservationsQuery,
} from './infrastructure/queries/list-magistrat-observations.query';
import {
  ListedMagistratPropositionsDto,
  ListMagistratPropositionsQuery,
} from './infrastructure/queries/list-magistrat-propositions.query';

@Injectable()
export class MagistratHistoryService {
  constructor(
    private readonly listMagistratPropositionsQuery: ListMagistratPropositionsQuery,
    private readonly listMagistratObservationsQuery: ListMagistratObservationsQuery,
  ) {}

  listPropositions(query: {
    magistratId: string;
    pagination: Pagination;
    role: RoleEnum;
  }): Promise<ListedMagistratPropositionsDto> {
    return this.listMagistratPropositionsQuery.handle(query);
  }

  listObservations(query: {
    magistratId: string;
    pagination: Pagination;
    role: RoleEnum;
  }): Promise<ListedMagistratObservationsDto> {
    return this.listMagistratObservationsQuery.handle(query);
  }
}
