import { Module } from '@nestjs/common';

import { ExcludedJuridictionsFinder } from './infrastructure/finders/excluded-juridictions.finder';
import { ExcludedMagistratsFinder } from './infrastructure/finders/excluded-magistrats.finder';
import { JuridictionsService } from './infrastructure/juridictions.service';
import { MemberRepository } from './infrastructure/member-repository';
import { MembersService } from './infrastructure/members.service';
import { DetailsMemberQuery } from './infrastructure/queries/details-member.query';
import { InternalFindMembersByFormationQuery } from './infrastructure/queries/internal-find-members-by-formation.query';
import { InternalFindMembersByFullNameQuery } from './infrastructure/queries/internal-find-members-by-full-name.query';
import { InternalFindMembersQuery } from './infrastructure/queries/internal-find-members.query';
import { InternalGetMemberQuery } from './infrastructure/queries/internal-get-member.query';
import { ListMembersQuery } from './infrastructure/queries/list-members.query';
import { SearchJuridictionsQuery } from './infrastructure/queries/search-juridictions.query';
import { JuridictionsController } from './juridictions.controller';
import { MembersController } from './members.controller';

@Module({
  controllers: [MembersController, JuridictionsController],
  exports: [MembersService],
  providers: [
    DetailsMemberQuery,
    ExcludedJuridictionsFinder,
    ExcludedMagistratsFinder,
    InternalFindMembersByFormationQuery,
    InternalFindMembersByFullNameQuery,
    InternalFindMembersQuery,
    InternalGetMemberQuery,
    JuridictionsService,
    ListMembersQuery,
    MemberRepository,
    MembersService,
    SearchJuridictionsQuery,
  ],
})
export class MembersModule {}
