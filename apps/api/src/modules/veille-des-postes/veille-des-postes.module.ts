import { forwardRef, Module } from '@nestjs/common';

import { CallsForApplicationsModule } from '../calls-for-applications/calls-for-applications.module';
import { TransparenceModule } from '../session/transparence/transparence.module';

import { CommentedPositionFinder } from './infrastructure/finders/commented-position.finder';
import { HeldPositionFinder } from './infrastructure/finders/held-position.finder';
import { HolderProposalsFinder } from './infrastructure/finders/holder-proposals.finder';
import { FindPositionCommentQuery } from './infrastructure/queries/find-position-comment.query';
import { FindPositionVacancyQuery } from './infrastructure/queries/find-position-vacancy.query';
import { ListCourDAppelFirstPresidentsQuery } from './infrastructure/queries/list-cour-d-appel-first-presidents.query';
import { ListCourDeCassationHoldersQuery } from './infrastructure/queries/list-cour-de-cassation-holders.query';
import { ListTribunalJudiciairePresidentsQuery } from './infrastructure/queries/list-tribunal-judiciaire-presidents.query';
import { OpenPositionVacancyAttachmentQuery } from './infrastructure/queries/open-position-vacancy-attachment.query';
import { PositionCommentRepository } from './infrastructure/repositories/position-comment.repository';
import { PositionVacancyRepository } from './infrastructure/repositories/position-vacancy.repository';
import { VeilleDesPostesInternalService } from './veille-des-postes-internal.service';
import { VeilleDesPostesController } from './veille-des-postes.controller';
import { VeilleDesPostesService } from './veille-des-postes.service';

@Module({
  controllers: [VeilleDesPostesController],
  exports: [VeilleDesPostesInternalService],
  imports: [CallsForApplicationsModule, forwardRef(() => TransparenceModule)],
  providers: [
    CommentedPositionFinder,
    FindPositionCommentQuery,
    FindPositionVacancyQuery,
    HeldPositionFinder,
    HolderProposalsFinder,
    ListCourDAppelFirstPresidentsQuery,
    ListCourDeCassationHoldersQuery,
    ListTribunalJudiciairePresidentsQuery,
    OpenPositionVacancyAttachmentQuery,
    PositionCommentRepository,
    PositionVacancyRepository,
    VeilleDesPostesInternalService,
    VeilleDesPostesService,
  ],
})
export class VeilleDesPostesModule {}
