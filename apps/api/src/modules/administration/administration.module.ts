import { Module } from '@nestjs/common';

import { DocsModule } from '../docs/docs.module';
import { SimpleAuthModule } from '../simple-auth';

import { AdministrationService } from './administration.service';
import { AdministrationController } from './infrastructure/administration.controller';
import { MembreTitreDeDeportController } from './infrastructure/membre-titre-de-deport.controller';
import { DetailsUserQuery } from './infrastructure/queries/details-user.query';
import { ListFonctionsAuCsmAttribueesQuery } from './infrastructure/queries/list-fonctions-au-csm-attribuees.query';
import { ListUsersQuery } from './infrastructure/queries/list-users.query';
import { RegistrationController } from './infrastructure/registration.controller';
import { UserRepository } from './infrastructure/repositories/user.repository';

@Module({
  controllers: [AdministrationController, MembreTitreDeDeportController, RegistrationController],
  exports: [AdministrationService],
  imports: [DocsModule, SimpleAuthModule],
  providers: [
    AdministrationService,
    UserRepository,
    ListUsersQuery,
    DetailsUserQuery,
    ListFonctionsAuCsmAttribueesQuery,
  ],
})
export class AdministrationModule {}
