import { forwardRef, Module } from '@nestjs/common';

import { AppelsACandidaturesModule } from '../appels-a-candidatures/appels-a-candidatures.module';
import { TransparenceModule } from '../session/transparence/transparence.module';

import { CommentedPosteFinder } from './infrastructure/finders/commented-poste.finder';
import { DeclaredVacanceFinder } from './infrastructure/finders/declared-vacance.finder';
import { HeldPosteFinder } from './infrastructure/finders/held-poste.finder';
import { MagistratPropositionsFinder } from './infrastructure/finders/magistrat-propositions.finder';
import { FindPosteCommentQuery } from './infrastructure/queries/find-poste-comment.query';
import { FindVacancePosteQuery } from './infrastructure/queries/find-vacance-poste.query';
import { ListMagistratsCourDeCassationQuery } from './infrastructure/queries/list-magistrats-cour-de-cassation.query';
import { ListPremiersPresidentsCourDAppelQuery } from './infrastructure/queries/list-premiers-presidents-cour-d-appel.query';
import { ListPresidentsTribunalJudiciaireQuery } from './infrastructure/queries/list-presidents-tribunal-judiciaire.query';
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
    DeclaredVacanceFinder,
    FindPosteCommentQuery,
    FindVacancePosteQuery,
    HeldPosteFinder,
    MagistratPropositionsFinder,
    ListPremiersPresidentsCourDAppelQuery,
    ListMagistratsCourDeCassationQuery,
    ListPresidentsTribunalJudiciaireQuery,
    OpenVacancePosteAttachmentQuery,
    PosteCommentRepository,
    VacancePosteRepository,
    VeilleDesPostesInternalService,
    VeilleDesPostesService,
  ],
})
export class VeilleDesPostesModule {}
