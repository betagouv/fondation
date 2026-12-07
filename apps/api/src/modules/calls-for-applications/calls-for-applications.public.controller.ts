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
import { ATTACHMENT_MAX_BYTES, ATTACHMENT_MIME_TYPES, FILE_EXTENSIONS } from '../framework/files';

import { CallsForApplicationsService } from './calls-for-applications.service';
import {
  PublishedDocumentMissingFilter,
  RETRY_AFTER_SECONDS,
} from './infrastructure/published-document-missing.filter';
import { ListedPublishedCallsForApplicationsDto } from './infrastructure/queries/list-published-calls-for-applications.query';

// The site reads the list again every 5 minutes
const CACHE_CONTROL = `private, max-age=${(5 * time.MINUTES) / time.SECONDS}`;

// the template is a pdf, an annex any file Fondation lets attach
const ANNEX_FORMATS = ATTACHMENT_MIME_TYPES.map((type) => FILE_EXTENSIONS[type].toUpperCase()).join(', ');

@ApiTags('Calls for applications')
@Controller('/api/public/v1')
export class CallsForApplicationsPublicController {
  constructor(private readonly callsForApplications: CallsForApplicationsService) {}

  @HasApiScope('calls-for-applications:read')
  @Get('/calls-for-applications')
  @ZodResponse({ status: HttpStatus.OK, type: ListedPublishedCallsForApplicationsDto })
  @Header('Cache-Control', CACHE_CONTROL)
  listPublishedCallsForApplications(): Promise<ListedPublishedCallsForApplicationsDto> {
    return this.callsForApplications.listPublishedCallsForApplications();
  }

  @HasApiScope('calls-for-applications:read')
  @Get('/calls-for-applications/:callId/documents/:documentId')
  @Header('Cache-Control', CACHE_CONTROL)
  @ApiProduces(...ATTACHMENT_MIME_TYPES)
  @ApiResponse({
    content: Object.fromEntries(
      ATTACHMENT_MIME_TYPES.map((type) => [type, { schema: { format: 'binary', type: 'string' } }]),
    ),
    description:
      'The file the `url` of a document of the list leads to, under its `name`: a PDF for the template, for an ' +
      `annex one of ${ANNEX_FORMATS}, ${ATTACHMENT_MAX_BYTES / (1_024 * 1_024)} MiB at most. These calls count, ` +
      'with those of the list, within the calls a minute the scope `calls-for-applications:read` allows',
    status: HttpStatus.OK,
  })
  @ApiNotFoundResponse({
    description: 'The call is not published, or the list no longer gives this document for it',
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
  findPublishedCallForApplicationsDocument(
    @Param('callId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND })) callId: string,
    @Param('documentId', new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND }))
    documentId: string,
  ): Promise<StreamableFile> {
    return this.callsForApplications.findPublishedCallForApplicationsDocument({ callId, documentId });
  }
}
