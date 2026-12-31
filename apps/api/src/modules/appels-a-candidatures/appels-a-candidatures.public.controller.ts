import {
  Controller,
  Get,
  Header,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  StreamableFile,
  UseFilters,
} from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiProduces,
  ApiResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';

import * as time from '../../utils/time';
import { HasApiScope } from '../api-clients';
import { ATTACHMENT_MAX_BYTES, FILE_MIME_TYPES } from '../framework/files';

import { AppelsACandidaturesService } from './appels-a-candidatures.service';
import {
  PublishedDocumentMissingFilter,
  RETRY_AFTER_SECONDS,
} from './infrastructure/published-document-missing.filter';
import { ListedPublishedAppelsACandidaturesDto } from './infrastructure/queries/list-published-appels-a-candidatures.query';

// The site reads the list again every 5 minutes. A document never changes under its id, but it can leave the list: no
// cache keeps it longer than the list
const CACHE_CONTROL = `private, max-age=${(5 * time.MINUTES) / time.SECONDS}`;

@ApiTags('Appels a candidatures')
@Controller('/api/public/v1')
export class AppelsACandidaturesPublicController {
  constructor(private readonly appelsACandidatures: AppelsACandidaturesService) {}

  @HasApiScope('appels-a-candidatures:read')
  @Get('/appels-a-candidatures')
  @ZodResponse({ status: HttpStatus.OK, type: ListedPublishedAppelsACandidaturesDto })
  @Header('Cache-Control', CACHE_CONTROL)
  listPublishedAppelsACandidatures(): Promise<ListedPublishedAppelsACandidaturesDto> {
    return this.appelsACandidatures.listPublishedAppelsACandidatures();
  }

  @HasApiScope('appels-a-candidatures:read')
  @Get('/appels-a-candidatures/:appelId/documents/:documentId')
  @Header('Cache-Control', CACHE_CONTROL)
  @ApiProduces(FILE_MIME_TYPES.pdf)
  @ApiResponse({
    content: { [FILE_MIME_TYPES.pdf]: { schema: { format: 'binary', type: 'string' } } },
    description:
      'The file the `url` of a document of the list leads to, under its `name`: a PDF of ' +
      `${ATTACHMENT_MAX_BYTES / (1_024 * 1_024)} MiB at most. These calls count, with those of the list, within ` +
      'the calls a minute the scope `appels-a-candidatures:read` allows',
    status: HttpStatus.OK,
  })
  @ApiNotFoundResponse({
    description: 'The appel is not published, or the list no longer gives this document for it',
  })
  @ApiServiceUnavailableResponse({
    description:
      'Fondation cannot read the file for now: the document stays in the list, download it again after ' +
      'the `Retry-After` delay',
    headers: {
      'Retry-After': {
        description: `Seconds to wait: ${RETRY_AFTER_SECONDS}`,
        schema: { type: 'integer' },
      },
    },
  })
  @ApiResponse({ description: 'An error of Fondation: download the document again later', status: '5XX' })
  @UseFilters(PublishedDocumentMissingFilter)
  findPublishedAppelACandidaturesDocument(
    @Param('appelId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) appelId: string,
    @Param('documentId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND }))
    documentId: string,
  ): Promise<StreamableFile> {
    return this.appelsACandidatures.findPublishedAppelACandidaturesDocument({ appelId, documentId });
  }
}
