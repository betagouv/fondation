import { forwardRef, Module } from '@nestjs/common';

import { AppelsACandidaturesModule } from '../appels-a-candidatures/appels-a-candidatures.module';
import { TransparenceModule } from '../session/transparence/transparence.module';

import { CommentedPosteFinder } from './infrastructure/finders/commented-poste.finder';
import { HeldPosteFinder } from './infrastructure/finders/held-poste.finder';
import { HolderPropositionsFinder } from './infrastructure/finders/holder-propositions.finder';
import { FindPosteCommentQuery } from './infrastructure/queries/find-poste-comment.query';
import { FindPosteVacancyQuery } from './infrastructure/queries/find-poste-vacancy.query';
import { ListCourDAppelFirstPresidentsQuery } from './infrastructure/queries/list-cour-d-appel-first-presidents.query';
import { ListCourDeCassationHoldersQuery } from './infrastructure/queries/list-cour-de-cassation-holders.query';
import { ListTribunalJudiciairePresidentsQuery } from './infrastructure/queries/list-tribunal-judiciaire-presidents.query';
import { OpenPosteVacancyAttachmentQuery } from './infrastructure/queries/open-poste-vacancy-attachment.query';
import { PosteCommentRepository } from './infrastructure/repositories/poste-comment.repository';
import { PosteVacancyRepository } from './infrastructure/repositories/poste-vacancy.repository';
import { VeilleDesPostesInternalService } from './veille-des-postes-internal.service';
import { VeilleDesPostesController } from './veille-des-postes.controller';
import { VeilleDesPostesService } from './veille-des-postes.service';

@Module({
  controllers: [VeilleDesPostesController],
  exports: [VeilleDesPostesInternalService],
  imports: [AppelsACandidaturesModule, forwardRef(() => TransparenceModule)],
  providers: [
    CommentedPosteFinder,
    FindPosteCommentQuery,
    FindPosteVacancyQuery,
    HeldPosteFinder,
    HolderPropositionsFinder,
    ListCourDAppelFirstPresidentsQuery,
    ListCourDeCassationHoldersQuery,
    ListTribunalJudiciairePresidentsQuery,
    OpenPosteVacancyAttachmentQuery,
    PosteCommentRepository,
    PosteVacancyRepository,
    VeilleDesPostesInternalService,
    VeilleDesPostesService,
  ],
})
export class VeilleDesPostesModule {}
