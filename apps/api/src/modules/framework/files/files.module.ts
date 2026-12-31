import { Global, Module } from '@nestjs/common';

import { Files } from './files';
import { FilesController } from './files.controller';
import { StoreFileInterceptor } from './multipart/store-file.interceptor';
import { Sanitizer } from './sanitizers';
import { Spreadsheet } from './spreadsheet';
import { StorableModule } from './storable/storable.module';

@Global()
@Module({
  controllers: [FilesController],
  exports: [Files, Sanitizer, Spreadsheet, StorableModule],
  imports: [StorableModule],
  providers: [Sanitizer, Spreadsheet, StoreFileInterceptor, Files],
})
export class FilesModule {}
