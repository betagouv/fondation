import { forwardRef, Module } from '@nestjs/common';

import { SimpleAuthModule } from '../../simple-auth';
import { TransparenceModule } from '../transparence/transparence.module';

import { DetailSyntheseQuery } from './infrastructure/queries/detail-synthese.query';
import { GetSyntheseAttachmentUrlQuery } from './infrastructure/queries/get-synthese-attachment-url.query';
import { ListSyntheseReadersQuery } from './infrastructure/queries/list-synthese-readers.query';
import { SyntheseRepository } from './infrastructure/synthese.repository';
import { SyntheseService } from './infrastructure/synthese.service';
import { SyntheseController } from './synthese.controller';

@Module({
  imports: [forwardRef(() => SimpleAuthModule), forwardRef(() => TransparenceModule)],
  controllers: [SyntheseController],
  providers: [
    SyntheseRepository,
    SyntheseService,
    DetailSyntheseQuery,
    GetSyntheseAttachmentUrlQuery,
    ListSyntheseReadersQuery,
  ],
  exports: [SyntheseService],
})
export class SyntheseModule {}
