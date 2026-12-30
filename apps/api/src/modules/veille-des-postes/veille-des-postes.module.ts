import { forwardRef, Module } from '@nestjs/common';

import { AppelsACandidaturesModule } from '../appels-a-candidatures/appels-a-candidatures.module';
import { TransparenceModule } from '../session/transparence/transparence.module';

import { CommentedPosteFinder } from './infrastructure/finders/commented-poste.finder';
import { HeldPosteFinder } from './infrastructure/finders/held-poste.finder';
import { MagistratPropositionsFinder } from './infrastructure/finders/magistrat-propositions.finder';
import { FindPosteCommentQuery } from './infrastructure/queries/find-poste-comment.query';
import { FindVacancePosteQuery } from './infrastructure/queries/find-vacance-poste.query';
import { ListCourDAppelFirstPresidentsQuery } from './infrastructure/queries/list-cour-d-appel-first-presidents.query';
import { ListMagistratsCourDeCassationQuery } from './infrastructure/queries/list-magistrats-cour-de-cassation.query';
import { ListTribunalJudiciairePresidentsQuery } from './infrastructure/queries/list-tribunal-judiciaire-presidents.query';
import { OpenVacancePosteAttachmentQuery } from './infrastructure/queries/open-vacance-poste-attachment.query';
import { PosteCommentRepository } from './infrastructure/repositories/poste-comment.repository';
import { VacancePosteRepository } from './infrastructure/repositories/vacance-poste.repository';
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
    FindVacancePosteQuery,
    HeldPosteFinder,
    MagistratPropositionsFinder,
    ListCourDAppelFirstPresidentsQuery,
    ListMagistratsCourDeCassationQuery,
    ListTribunalJudiciairePresidentsQuery,
    OpenVacancePosteAttachmentQuery,
    PosteCommentRepository,
    VacancePosteRepository,
    VeilleDesPostesInternalService,
    VeilleDesPostesService,
  ],
})
export class VeilleDesPostesModule {}
