import { Module } from '@nestjs/common';

import { DocsModule } from '../docs/docs.module';
import { SimpleAuthModule } from '../simple-auth';

import { AdministrationService } from './administration.service';
import { AdministrationController } from './infrastructure/administration.controller';
import { MemberTitreDeDeportController } from './infrastructure/member-titre-de-deport.controller';
import { DetailsUserQuery } from './infrastructure/queries/details-user.query';
import { ListFonctionAuCsmHoldersQuery } from './infrastructure/queries/list-fonction-au-csm-holders.query';
import { ListUsersQuery } from './infrastructure/queries/list-users.query';
import { RegistrationController } from './infrastructure/registration.controller';
import { UserRepository } from './infrastructure/repositories/user.repository';

@Module({
  controllers: [AdministrationController, MemberTitreDeDeportController, RegistrationController],
  exports: [AdministrationService],
  imports: [DocsModule, SimpleAuthModule],
  providers: [
    AdministrationService,
    UserRepository,
    ListUsersQuery,
    DetailsUserQuery,
    ListFonctionAuCsmHoldersQuery,
  ],
})
export class AdministrationModule {}
