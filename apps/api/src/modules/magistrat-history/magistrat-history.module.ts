import { Module } from '@nestjs/common';

import { ObservationModule } from '../observation/observation.module';
import { TransparenceModule } from '../session/transparence/transparence.module';

import { ListMagistratObservationsQuery } from './infrastructure/queries/list-magistrat-observations.query';
import { ListMagistratPropositionsQuery } from './infrastructure/queries/list-magistrat-propositions.query';
import { MagistratHistoryController } from './magistrat-history.controller';
import { MagistratHistoryService } from './magistrat-history.service';

// reads the sessions and the observations of a magistrat: lives apart so that Magistrat depends on no other module
@Module({
  controllers: [MagistratHistoryController],
  imports: [ObservationModule, TransparenceModule],
  providers: [ListMagistratObservationsQuery, ListMagistratPropositionsQuery, MagistratHistoryService],
})
export class MagistratHistoryModule {}
