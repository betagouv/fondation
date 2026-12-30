import { Module, forwardRef } from '@nestjs/common';

import { DocsModule } from '../../docs/docs.module';
import { IngestModule } from '../../ingest/ingest.module';
import { MagistratModule } from '../../magistrat/magistrat.module';
import { MembresModule } from '../../membres';
import { ObservationModule } from '../../observation/observation.module';
import { RapportModule } from '../../rapport/rapport.module';
import { SyntheseModule } from '../syntheses/synthese.module';

import { ArchivedSessionsController } from './archived-sessions.controller';
import { AffectationVersionFinder } from './infrastructure/finders/affectation-version.finder';
import { AuditionPublicationFinder } from './infrastructure/finders/audition-publication.finder';
import { AuditionsSeenFinder } from './infrastructure/finders/auditions-seen.finder';
import { AutoAffectationsFinder } from './infrastructure/finders/auto-affectations.finder';
import { HydratedPropositionsFinder } from './infrastructure/finders/hydrated-propositions.finder';
import { LolfiNominationSessionFinder } from './infrastructure/finders/lolfi-nomination-session.finder';
import { LolfiTransparencePropositionsFinder } from './infrastructure/finders/lolfi-propositions.finder';
import { MagistratExcludedMembresFinder } from './infrastructure/finders/magistrat-excluded-membres.finder';
import { MembresDeportesFinder } from './infrastructure/finders/membres-deportes.finder';
import { PropositionCommentChangesFinder } from './infrastructure/finders/proposition-comment-changes.finder';
import { PropositionJuridictionsFinder } from './infrastructure/finders/proposition-juridictions.finder';
import { PropositionOutcomesFinder } from './infrastructure/finders/proposition-outcomes.finder';
import { PropositionsProgressFinder } from './infrastructure/finders/propositions-progress.finder';
import { PropositionsRestitueesFinder } from './infrastructure/finders/propositions-restituees.finder';
import { RapporteursAffectationFinder } from './infrastructure/finders/rapporteurs-affectation.finder';
import { SessionAuditionsFinder } from './infrastructure/finders/session-auditions.finder';
import { SessionLabelsFinder } from './infrastructure/finders/session-labels.finder';
import { SessionStatusesFinder } from './infrastructure/finders/session-statuses.finder';
import { SessionsRestitueesFinder } from './infrastructure/finders/sessions-restituees.finder';
import { SynchronisedLolfiSessionsFinder } from './infrastructure/finders/synchronised-lolfi-sessions.finder';
import { TransparencePropositionsFinder } from './infrastructure/finders/transparence-propositions.finder';
import { NominationSessionFinder } from './infrastructure/finders/transparence-session.finder';
import { UnaffectedPropositionsFinder } from './infrastructure/finders/unaffected-propositions.finder';
import { CountPropositionsByStatusQuery } from './infrastructure/queries/count-propositions-by-status.query';
import { CountSessionAuditionsQuery } from './infrastructure/queries/count-session-auditions.query';
import { CountUnaffectedPropositionsQuery } from './infrastructure/queries/count-unaffected-propositions.query';
import { CountUsersNewSessionsQuery } from './infrastructure/queries/count-users-new-sessions.query';
import { DetailAffectationHistoryQuery } from './infrastructure/queries/detail-affectation-history.query';
import { DetailAuditionsPublicationQuery } from './infrastructure/queries/detail-auditions-publication.query';
import { DetailNominationSessionAttachmentQuery } from './infrastructure/queries/detail-nomination-session-attachment.query';
import { DetailNominationSessionQuery } from './infrastructure/queries/detail-nomination-session.query';
import { DetailPropositionAttachmentQuery } from './infrastructure/queries/detail-proposition-attachment.query';
import { DetailPropositionAuditionHistoryQuery } from './infrastructure/queries/detail-proposition-audition-history.query';
import { DetailSessionCommentQuery } from './infrastructure/queries/detail-session-comment.query';
import { GetLolfiMagistratUrlQuery } from './infrastructure/queries/get-lolfi-magistrat-url.query';
import { InternalFindDocsPropositionsQuery } from './infrastructure/queries/internal-find-docs-propositions.query';
import { InternalListMagistratPropositionsQuery } from './infrastructure/queries/internal-list-magistrat-propositions.query';
import { ListArchivedNominationSessionsQuery } from './infrastructure/queries/list-archived-nomination-sessions.query';
import { ListCurrentlyAffectedRapporteursQuery } from './infrastructure/queries/list-currently-affected-rapporteurs.query';
import { ListMembreSessionsQuery } from './infrastructure/queries/list-membre-sessions.query';
import { ListMissingEvaluationsAsExcelQuery } from './infrastructure/queries/list-missing-evaluations-as-excel.query';
import { ListNominationSessionAttachmentsQuery } from './infrastructure/queries/list-nomination-session-attachments.query';
import { ListNominationSessionsQuery } from './infrastructure/queries/list-nomination-sessions.query';
import { ListPropositionAttachmentsQuery } from './infrastructure/queries/list-proposition-attachments.query';
import { ListPropositionsAsExcelQuery } from './infrastructure/queries/list-propositions-as-excel.query';
import { ListPropositionsQuery } from './infrastructure/queries/list-propositions.query';
import { ListSessionAuditionsAsExcelQuery } from './infrastructure/queries/list-session-auditions-as-excel.query';
import { ListSessionAuditionsQuery } from './infrastructure/queries/list-session-auditions.query';
import { SessionTransparenceRepository } from './infrastructure/repositories/session-transparence.repository';
import { TransparenceService } from './infrastructure/transparence.service';
import { MembreSessionsController } from './membre-sessions.controller';
import { SessionController } from './transparence.controller';

@Module({
  controllers: [ArchivedSessionsController, MembreSessionsController, SessionController],
  exports: [TransparenceService, SyntheseModule],
  imports: [
    SyntheseModule,
    MembresModule,
    forwardRef(() => IngestModule),
    forwardRef(() => DocsModule),
    MagistratModule,
    forwardRef(() => ObservationModule),
    forwardRef(() => RapportModule),
  ],
  providers: [
    AffectationVersionFinder,
    AuditionPublicationFinder,
    AuditionsSeenFinder,
    AutoAffectationsFinder,
    CountPropositionsByStatusQuery,
    CountSessionAuditionsQuery,
    CountUnaffectedPropositionsQuery,
    CountUsersNewSessionsQuery,
    DetailAffectationHistoryQuery,
    DetailAuditionsPublicationQuery,
    DetailNominationSessionAttachmentQuery,
    DetailNominationSessionQuery,
    DetailPropositionAttachmentQuery,
    DetailPropositionAuditionHistoryQuery,
    DetailSessionCommentQuery,
    GetLolfiMagistratUrlQuery,
    HydratedPropositionsFinder,
    InternalFindDocsPropositionsQuery,
    InternalListMagistratPropositionsQuery,
    ListMembreSessionsQuery,
    ListPropositionAttachmentsQuery,
    ListPropositionsAsExcelQuery,
    ListPropositionsQuery,
    LolfiTransparencePropositionsFinder,
    PropositionCommentChangesFinder,
    PropositionJuridictionsFinder,
    PropositionOutcomesFinder,
    PropositionsProgressFinder,
    PropositionsRestitueesFinder,
    TransparencePropositionsFinder,
    UnaffectedPropositionsFinder,
    ListCurrentlyAffectedRapporteursQuery,
    ListMissingEvaluationsAsExcelQuery,
    ListSessionAuditionsAsExcelQuery,
    ListSessionAuditionsQuery,
    ListNominationSessionAttachmentsQuery,
    ListNominationSessionsQuery,
    LolfiNominationSessionFinder,
    MagistratExcludedMembresFinder,
    ListArchivedNominationSessionsQuery,
    NominationSessionFinder,
    MembresDeportesFinder,
    SessionsRestitueesFinder,
    SessionLabelsFinder,
    SessionStatusesFinder,
    RapporteursAffectationFinder,
    SessionAuditionsFinder,
    SessionTransparenceRepository,
    SynchronisedLolfiSessionsFinder,
    TransparenceService,
  ],
})
export class TransparenceModule {}
