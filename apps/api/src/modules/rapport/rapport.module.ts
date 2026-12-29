import { forwardRef, Module } from '@nestjs/common';

import { TransparenceModule } from '../session/transparence/transparence.module';

import { MembreRapportStatesFinder } from './infrastructure/finders/membre-rapport-states.finder';
import { RapportOwnersFinder } from './infrastructure/finders/rapport-owners.finder';
import { DetailRapportQuery } from './infrastructure/queries/detail-rapport.query';
import { GetRapportAttachmentUrlQuery } from './infrastructure/queries/get-rapport-attachment-url.query';
import { ListMembreSessionRapportsQuery } from './infrastructure/queries/list-membre-session-rapports.query';
import { SearchNominationFileMembresRapportQuery } from './infrastructure/queries/search-nomination-file-membres-rapport.query';
import { RapportRepository } from './infrastructure/rapport.repository';
import { SessionRapportsRepository } from './infrastructure/session-rapports.repository';
import { MembreRapportsController } from './membre-rapports.controller';
import { RapportController } from './rapport.controller';
import { RapportService } from './rapport.service';

@Module({
  controllers: [MembreRapportsController, RapportController],
  exports: [RapportService],
  imports: [forwardRef(() => TransparenceModule)],
  providers: [
    DetailRapportQuery,
    GetRapportAttachmentUrlQuery,
    ListMembreSessionRapportsQuery,
    MembreRapportStatesFinder,
    RapportOwnersFinder,
    RapportRepository,
    RapportService,
    SearchNominationFileMembresRapportQuery,
    SessionRapportsRepository,
  ],
})
export class RapportModule {}
