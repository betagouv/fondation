import { Injectable } from '@nestjs/common';

import { ListedJuridictions, SearchJuridictionsQuery } from './queries/search-juridictions.query';

@Injectable()
export class JuridictionsService {
  constructor(private readonly searchJuridictionsQuery: SearchJuridictionsQuery) {}

  search(query: {
    search: string | undefined;
    includeIds: string[] | undefined;
  }): Promise<ListedJuridictions> {
    return this.searchJuridictionsQuery.handle(query);
  }
}
