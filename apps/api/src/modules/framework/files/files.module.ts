import { Global, Module } from '@nestjs/common';

import { Files } from './files';
import { FilesController } from './files.controller';
import { StoreFileInterceptor } from './multipart/store-file.interceptor';
import { Sanitizer } from './sanitizers';
import { Spreadsheet } from './spreadsheet';
import { StorableModule } from './storable/storable.module';

@Global()
@Module({
  imports: [StorableModule],
  exports: [Files, Sanitizer, Spreadsheet, StorableModule],
  controllers: [FilesController],
  providers: [Sanitizer, Spreadsheet, StoreFileInterceptor, Files],
})
export class FilesModule {}
