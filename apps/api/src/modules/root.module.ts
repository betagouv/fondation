import { Module } from '@nestjs/common';

import { ActionLogModule } from './action-log/action-log.module';
import { AdministrationModule } from './administration/administration.module';
import { ApiClientsModule } from './api-clients';
import { AppelsACandidaturesModule } from './appels-a-candidatures/appels-a-candidatures.module';
import { DocsModule } from './docs/docs.module';
import { FeedbacksModule } from './feedbacks/feedbacks.module';
import { FrameworkModule } from './framework/framework.module';
import { HelpModule } from './help/help.module';
import { IngestModule } from './ingest/ingest.module';
import { MagistratHistoryModule } from './magistrat-history/magistrat-history.module';
import { MagistratModule } from './magistrat/magistrat.module';
import { MaintenanceModule } from './maintenance/maintenance.module';
import { MembresModule } from './membres';
import { NewsModule } from './news/news.module';
import { ObservationModule } from './observation/observation.module';
import { RapportModule } from './rapport/rapport.module';
import { TransparenceModule } from './session/transparence/transparence.module';
import { SimpleAuthModule } from './simple-auth';
import { SurveyModule } from './survey/survey.module';
import { VeilleDesPostesModule } from './veille-des-postes/veille-des-postes.module';

@Module({
  imports: [
    SimpleAuthModule,
    ApiClientsModule,
    RapportModule,
    IngestModule,
    TransparenceModule,
    MembresModule,
    MagistratModule,
    MagistratHistoryModule,
    MaintenanceModule,
    ObservationModule,
    AdministrationModule,
    DocsModule,
    SurveyModule,
    HelpModule,
    FeedbacksModule,
    VeilleDesPostesModule,
    AppelsACandidaturesModule,
    ActionLogModule,
    NewsModule,
  ],
})
class FondationModule {}

@Module({ imports: [FrameworkModule, FondationModule] })
export class RootModule {}
