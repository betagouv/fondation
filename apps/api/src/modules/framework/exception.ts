import {
  Catch,
  HttpException,
  Logger,
  Module,
  Optional,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import type { Request as ExpressRequest, Response as ExpressResponse } from 'express';
import z from 'zod';

import { SentryService } from './observability';
import { WideEvent } from './wide-event';

/** what errorAnswerOf puts in every error answer: an error DTO spreads it for its contract to say so */
export const errorAnswerShape = {
  statusCode: z.number().int().meta({ description: 'The HTTP status of the answer' }),
  timestamp: z.iso.datetime().meta({ description: 'When Fondation answered' }),
  path: z.string().meta({ description: 'The path of the request, with its query string' }),
};

export function errorAnswerOf(status: number, request: ExpressRequest) {
  return { statusCode: status, timestamp: new Date().toISOString(), path: request.url };
}

@Catch()
export class CatchEverythingFilter implements ExceptionFilter {
  private readonly logger = new Logger(CatchEverythingFilter.name);

  constructor(
    // A union type would be emitted as Object: Nest would never find the provider
    @Optional() private readonly sentryService?: SentryService,
    @Optional() private readonly wideEvent?: WideEvent,
  ) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<ExpressRequest>();
    const status = exception instanceof HttpException ? exception.getStatus() : 500;
    this.wideEvent?.failWith(exception, request);

    // A 4xx has no line of its own, the event of the request tells it. A 500 keeps its stack, which the event leaves
    // out and which only Sentry would have, off on a developer's machine. The error itself, which writes its cause too
    if (status >= 500) {
      this.sentryService?.captureException(exception, request, status);
      this.logger.error(exception);
    }

    const exceptionResponse = exception instanceof HttpException ? exception.getResponse() : {};
    ctx
      .getResponse<ExpressResponse>()
      // Nest sets the `@Header` of a route before running it: without this, its errors would be cached like its answers
      .setHeader('Cache-Control', 'no-store')
      .status(status)
      .json({
        ...errorAnswerOf(status, request),
        ...(typeof exceptionResponse === 'object' ? exceptionResponse : {}),
      });
  }
}

@Module({
  providers: [{ provide: APP_FILTER, useClass: CatchEverythingFilter }],
})
export class ExceptionModule {}
