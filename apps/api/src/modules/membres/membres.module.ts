import { Module } from '@nestjs/common';

import { ExcludedJuridictionsFinder } from './infrastructure/finders/excluded-juridictions.finder';
import { ExcludedMagistratsFinder } from './infrastructure/finders/excluded-magistrats.finder';
import { JuridictionsService } from './infrastructure/juridictions.service';
import { MembreRepository } from './infrastructure/membre-repository';
import { MembresService } from './infrastructure/membres.service';
import { DetailsMembreQuery } from './infrastructure/queries/details-membre.query';
import { InternalFindMembresByFormationQuery } from './infrastructure/queries/internal-find-membres-by-formation.query';
import { InternalFindMembresByFullNameQuery } from './infrastructure/queries/internal-find-membres-by-full-name.query';
import { InternalFindMembresQuery } from './infrastructure/queries/internal-find-membres.query';
import { InternalGetMembreQuery } from './infrastructure/queries/internal-get-membre.query';
import { ListMembresQuery } from './infrastructure/queries/list-membres.query';
import { SearchJuridictionsQuery } from './infrastructure/queries/search-juridictions.query';
import { JuridictionsController } from './juridictions.controller';
import { MembresController } from './membres.controller';

@Module({
  controllers: [MembresController, JuridictionsController],
  exports: [MembresService],
  providers: [
    DetailsMembreQuery,
    ExcludedJuridictionsFinder,
    ExcludedMagistratsFinder,
    InternalFindMembresByFormationQuery,
    InternalFindMembresByFullNameQuery,
    InternalFindMembresQuery,
    InternalGetMembreQuery,
    JuridictionsService,
    ListMembresQuery,
    MembreRepository,
    MembresService,
    SearchJuridictionsQuery,
  ],
})
export class MembresModule {}
