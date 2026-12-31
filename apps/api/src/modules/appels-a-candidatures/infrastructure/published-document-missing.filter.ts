import { Catch, HttpStatus, Optional, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { Request as ExpressRequest, Response as ExpressResponse } from 'express';

import * as time from '../../../utils/time';
import { errorAnswerOf } from '../../framework/exception';
import { FileMissingFromStorage } from '../../framework/files';
import { WideEvent } from '../../framework/wide-event';

/** each retry costs a read of the storage, a warning in Sentry and an appel within the quota of the client */
export const RETRY_AFTER_SECONDS = (5 * time.MINUTES) / time.SECONDS;

/**
 * A 503 the site retries, where the 404 of FileMissingFromStorage would tell it the appel no longer gives the document:
 * it would not download it again until its `updatedAt` changes, which restoring the file does not do. Files already
 * reported the missing file to Sentry: answered here rather than by CatchEverythingFilter, which would report it again
 */
@Catch(FileMissingFromStorage)
export class PublishedDocumentMissingFilter implements ExceptionFilter {
  constructor(@Optional() private readonly wideEvent?: WideEvent) {}

  catch(exception: FileMissingFromStorage, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<ExpressRequest>();
    this.wideEvent?.failWith(exception, request);

    const status = HttpStatus.SERVICE_UNAVAILABLE;
    http
      .getResponse<ExpressResponse>()
      // Nest sets the `@Header` of the route before running it: the site would otherwise wait 5 minutes to retry
      .setHeader('Cache-Control', 'no-store')
      .setHeader('Retry-After', String(RETRY_AFTER_SECONDS))
      .status(status)
      .json(errorAnswerOf(status, request));
  }
}
